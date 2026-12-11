import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  FirestoreError,
  getDocFromServer,
  getDocsFromServer,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore';

import { planDishCopy } from '../../lib/dishCopy';
import { buildBootstrapDocs, chooseReturnHousehold, newHouseholdId } from '../../lib/household';
import { generateInviteCode, isInviteCode, normalizeCode } from '../../lib/inviteCode';
import type { Dish, Household, Ingredient } from '../../types';

/*
 * Household membership operations. Each one is a batched client write that the
 * security rules check (there is no server code). They take the Firestore
 * instance as a parameter so the same code runs against the emulator in the
 * flow tests. All of them need a connection: they read from the server, and a
 * batch that is never confirmed must not look done.
 */

const MAX_BATCH = 500;

const householdRef = (db: Firestore, hid: string) => doc(db, 'households', hid);
const memberRef = (db: Firestore, hid: string, uid: string) =>
  doc(db, 'households', hid, 'members', uid);
const userRef = (db: Firestore, uid: string) => doc(db, 'users', uid);
const inviteRef = (db: Firestore, code: string) => doc(db, 'invites', code);
const privateInviteRef = (db: Firestore, hid: string) =>
  doc(db, 'households', hid, 'private', 'invite');
const sub = (db: Firestore, hid: string, name: 'dishes' | 'ingredients') =>
  collection(db, 'households', hid, name);

/** The one message for every failed join, so codes can't be probed. */
export const JOIN_FAILED = "That code doesn't work";

/** A join failure the person can act on; `message` is safe to show. */
export class JoinError extends Error {}

export interface Person {
  uid: string;
  displayName: string;
}

const isPermissionDenied = (e: unknown) =>
  e instanceof FirestoreError
    ? e.code === 'permission-denied'
    : (e as { code?: string })?.code === 'permission-denied';

/** Applies `write` to every item, committing in batches of at most 500. */
async function chunkedWrite<T>(
  db: Firestore,
  items: readonly T[],
  write: (batch: WriteBatch, item: T) => void,
): Promise<void> {
  for (let start = 0; start < items.length; start += MAX_BATCH) {
    const batch = writeBatch(db);
    for (const item of items.slice(start, start + MAX_BATCH)) write(batch, item);
    await batch.commit();
  }
}

// ---------------------------------------------------------------- invites

/**
 * Creates a new invite code for the household, replacing `oldCode` if given,
 * in one batch: the old code stops working at once. Owner only.
 */
export async function createOrRegenerateInvite(
  db: Firestore,
  householdId: string,
  oldCode?: string | null,
): Promise<string> {
  const code = generateInviteCode();
  const batch = writeBatch(db);
  batch.set(inviteRef(db, code), { householdId });
  batch.set(privateInviteRef(db, householdId), { code });
  if (oldCode && oldCode !== code) batch.delete(inviteRef(db, oldCode));
  await batch.commit();
  return code;
}

// ---------------------------------------------------------------- copying dishes

/**
 * Copies the person's own dishes from one household into another (same ids,
 * ingredients matched by name, missing ones created). Safe to repeat: a
 * second run overwrites the same documents. Returns how many dishes it copied.
 */
export async function copyMyDishes(
  db: Firestore,
  uid: string,
  fromHid: string,
  toHid: string,
): Promise<number> {
  if (fromHid === toHid) return 0;
  const [dishes, sourceIngredients, targetIngredients] = await Promise.all([
    getDocsFromServer(query(sub(db, fromHid, 'dishes'), where('ownerUid', '==', uid))),
    getDocsFromServer(sub(db, fromHid, 'ingredients')),
    getDocsFromServer(sub(db, toHid, 'ingredients')),
  ]);
  const withId = <T>(d: { id: string; data: () => unknown }) =>
    ({ ...(d.data() as object), id: d.id }) as T;
  const plan = planDishCopy(
    dishes.docs.map((d) => withId<Dish>(d)),
    sourceIngredients.docs.map((d) => withId<Ingredient>(d)),
    targetIngredients.docs.map((d) => withId<Ingredient>(d)),
    uid,
    () => doc(sub(db, toHid, 'ingredients')).id,
  );

  // Ingredients first, so a dish never points at an ingredient that isn't there.
  const writes = [
    ...plan.ingredientsToCreate.map(({ id, ...data }) => ({
      id,
      data,
      name: 'ingredients' as const,
    })),
    ...plan.dishesToWrite.map(({ id, ...data }) => ({ id, data, name: 'dishes' as const })),
  ];
  await chunkedWrite(db, writes, (batch, w) => {
    batch.set(doc(sub(db, toHid, w.name), w.id), w.data);
  });
  return plan.dishesToWrite.length;
}

// ---------------------------------------------------------------- joining

export interface JoinResult {
  householdId: string;
  /** Set when joining worked but copying the dishes did not (offer a retry). */
  copyError: Error | null;
}

/**
 * Joins the household the code points at. The person must be the only member
 * of their current household, which stays as it is (dormant) so they can go
 * back to it. Optionally copies their own dishes over afterwards.
 */
export async function joinHousehold(
  db: Firestore,
  person: Person,
  currentHouseholdId: string,
  input: string,
  bringDishes: boolean,
): Promise<JoinResult> {
  const code = normalizeCode(input);
  if (!isInviteCode(code)) throw new JoinError(JOIN_FAILED);

  const current = await getDocFromServer(householdRef(db, currentHouseholdId));
  const currentMembers = (current.data()?.memberUids as string[] | undefined) ?? [];
  if (currentMembers.length > 1) {
    throw new JoinError('Leave your current household before joining another one.');
  }

  let householdId: string;
  try {
    const invite = await getDocFromServer(inviteRef(db, code));
    householdId = invite.data()?.householdId as string;
    if (!invite.exists() || typeof householdId !== 'string') throw new JoinError(JOIN_FAILED);
  } catch (e) {
    if (e instanceof JoinError) throw e;
    if (isPermissionDenied(e)) throw new JoinError(JOIN_FAILED);
    throw e; // offline and the like: not the code's fault
  }
  if (householdId === currentHouseholdId) throw new JoinError("You're already in this household.");

  const batch = writeBatch(db);
  batch.set(memberRef(db, householdId, person.uid), {
    displayName: person.displayName,
    role: 'member',
    joinedAt: serverTimestamp(),
    joinCode: code,
  });
  batch.update(householdRef(db, householdId), { memberUids: arrayUnion(person.uid) });
  batch.update(userRef(db, person.uid), { householdId });
  try {
    await batch.commit();
  } catch (e) {
    // Wrong or replaced code, a full household, …: the rules don't say which.
    if (isPermissionDenied(e)) throw new JoinError(JOIN_FAILED);
    throw e;
  }

  let copyError: Error | null = null;
  if (bringDishes) {
    try {
      await copyMyDishes(db, person.uid, currentHouseholdId, householdId);
    } catch (e) {
      copyError = e as Error;
    }
  }
  return { householdId, copyError };
}

// ---------------------------------------------------------------- returning home

/**
 * The household to return to after leaving or removal: the solo household
 * households/{uid} while the person is its only member and owner, otherwise a
 * new personal household (created in `batch` when one is given).
 */
async function returnHousehold(
  db: Firestore,
  person: Person,
): Promise<{ id: string; create: boolean }> {
  let solo: Pick<Household, 'ownerUid' | 'memberUids'> | null = null;
  try {
    const snap = await getDocFromServer(householdRef(db, person.uid));
    solo = snap.exists() ? (snap.data() as Household) : null;
  } catch (e) {
    // Someone else's household now (the person transferred it and left): not usable.
    if (!isPermissionDenied(e)) throw e;
  }
  return chooseReturnHousehold(person.uid, solo, () =>
    newHouseholdId(person.uid, doc(collection(db, 'households')).id),
  );
}

function addCreateHousehold(db: Firestore, batch: WriteBatch, person: Person, hid: string) {
  const docs = buildBootstrapDocs(person, serverTimestamp());
  batch.set(householdRef(db, hid), docs.household);
  batch.set(memberRef(db, hid, person.uid), docs.member);
}

/**
 * Leaves the household and goes back to the person's own. With `copyDishes`,
 * their dishes are copied there first (creating that household first when
 * needed). The dishes also stay in the household they leave.
 */
export async function leaveHousehold(
  db: Firestore,
  person: Person,
  householdId: string,
  copyDishes: boolean,
): Promise<string> {
  const target = await returnHousehold(db, person);
  if (target.id === householdId) throw new Error('This is already your own household.');

  const batch = writeBatch(db);
  if (target.create) {
    if (copyDishes) {
      // Copying needs the household to exist (dish writes check membership).
      const create = writeBatch(db);
      addCreateHousehold(db, create, person, target.id);
      await create.commit();
    } else {
      addCreateHousehold(db, batch, person, target.id);
    }
  }
  if (copyDishes) await copyMyDishes(db, person.uid, householdId, target.id);

  batch.update(householdRef(db, householdId), { memberUids: arrayRemove(person.uid) });
  batch.delete(memberRef(db, householdId, person.uid));
  batch.update(userRef(db, person.uid), { householdId: target.id });
  await batch.commit();
  return target.id;
}

/**
 * After being removed: point users/{uid} at the person's own household again
 * (the owner who removed them can't change that document).
 */
export async function returnAfterRemoval(db: Firestore, person: Person): Promise<string> {
  const target = await returnHousehold(db, person);
  const batch = writeBatch(db);
  if (target.create) addCreateHousehold(db, batch, person, target.id);
  batch.update(userRef(db, person.uid), { householdId: target.id });
  await batch.commit();
  return target.id;
}

// ---------------------------------------------------------------- owner actions

/** Owner only: takes the member out. Their dishes stay in the household. */
export async function removeMember(db: Firestore, householdId: string, uid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.update(householdRef(db, householdId), { memberUids: arrayRemove(uid) });
  batch.delete(memberRef(db, householdId, uid));
  await batch.commit();
}

/** Owner only: makes another member the owner; the old owner becomes a member. */
export async function transferOwnership(
  db: Firestore,
  householdId: string,
  ownerUid: string,
  newOwnerUid: string,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(householdRef(db, householdId), { ownerUid: newOwnerUid });
  batch.update(memberRef(db, householdId, ownerUid), { role: 'member' });
  batch.update(memberRef(db, householdId, newOwnerUid), { role: 'owner' });
  await batch.commit();
}

/** Owner only. */
export async function renameHousehold(
  db: Firestore,
  householdId: string,
  name: string,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(householdRef(db, householdId), { name: name.trim() });
  await batch.commit();
}
