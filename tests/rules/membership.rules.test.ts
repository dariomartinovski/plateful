import { readFileSync } from 'node:fs';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

/*
 * Household "alice": Alice owns it, Bob is a member, its invite code is CODE.
 * Dave and Erin each have their own solo household. Mallory has nothing.
 */
const H = 'alice';
const CODE = 'K7M29QXP';

let env: RulesTestEnvironment;

const as = (uid: string): Firestore =>
  env.authenticatedContext(uid).firestore() as unknown as Firestore;
const anon = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;

async function seed(fn: (db: Firestore) => Promise<void>) {
  await env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore() as unknown as Firestore));
}

async function soloHousehold(db: Firestore, uid: string) {
  await setDoc(doc(db, 'households', uid), {
    name: `${uid}'s household`,
    ownerUid: uid,
    memberUids: [uid],
    inviteCode: null,
  });
  await setDoc(doc(db, 'households', uid, 'members', uid), { displayName: uid, role: 'owner' });
  await setDoc(doc(db, 'users', uid), { displayName: uid, householdId: uid });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-plateful-membership',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await seed(async (db) => {
    await setDoc(doc(db, 'households', H), {
      name: "Alice's household",
      ownerUid: 'alice',
      memberUids: ['alice', 'bob'],
      inviteCode: null,
    });
    await setDoc(doc(db, 'households', H, 'members', 'alice'), {
      displayName: 'Alice',
      role: 'owner',
    });
    await setDoc(doc(db, 'households', H, 'members', 'bob'), {
      displayName: 'Bob',
      role: 'member',
      joinCode: CODE,
    });
    await setDoc(doc(db, 'users', 'alice'), { displayName: 'Alice', householdId: H });
    await setDoc(doc(db, 'users', 'bob'), { displayName: 'Bob', householdId: H });
    await setDoc(doc(db, 'invites', CODE), { householdId: H });
    await setDoc(doc(db, 'households', H, 'private', 'invite'), { code: CODE });
    await setDoc(doc(db, 'households', H, 'dishes', 'alice-dish'), {
      title: 'Pancakes',
      ownerUid: 'alice',
      ownerName: 'Alice',
      lastCookedAt: null,
      lines: [
        { ingredientId: 'egg', amount: 2, unit: null },
        { ingredientId: 'milk', amount: 200, unit: 'ml' },
      ],
    });
    await soloHousehold(db, 'dave');
    await soloHousehold(db, 'erin');
    await setDoc(doc(db, 'invites', 'DDDDDDDD'), { householdId: 'dave' });
  });
});

/** What the app's joinHousehold() writes in its first batch. */
function join(db: Firestore, uid: string, code: string | null, opts: { member?: boolean } = {}) {
  const batch = writeBatch(db);
  if (opts.member !== false) {
    batch.set(doc(db, 'households', H, 'members', uid), {
      displayName: uid,
      role: 'member',
      joinedAt: serverTimestamp(),
      ...(code === null ? {} : { joinCode: code }),
    });
  }
  batch.update(doc(db, 'households', H), { memberUids: arrayUnion(uid) });
  batch.update(doc(db, 'users', uid), { householdId: H });
  return batch.commit();
}

/** What leaveHousehold() writes: out of H, back to `to`. */
function leave(db: Firestore, uid: string, to: string) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'households', H), { memberUids: arrayRemove(uid) });
  batch.delete(doc(db, 'households', H, 'members', uid));
  batch.update(doc(db, 'users', uid), { householdId: to });
  return batch.commit();
}

function remove(db: Firestore, uid: string) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'households', H), { memberUids: arrayRemove(uid) });
  batch.delete(doc(db, 'households', H, 'members', uid));
  return batch.commit();
}

function transfer(db: Firestore, from: string, to: string, opts: { roles?: boolean } = {}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'households', H), { ownerUid: to });
  if (opts.roles !== false) {
    batch.update(doc(db, 'households', H, 'members', from), { role: 'member' });
    batch.update(doc(db, 'households', H, 'members', to), { role: 'owner' });
  }
  return batch.commit();
}

/** A fresh personal household (id "<uid>_<random>") with its owner document. */
function createHousehold(
  db: Firestore,
  uid: string,
  hid: string,
  opts: { member?: boolean; memberUids?: string[]; ownerUid?: string; pointUser?: boolean } = {},
) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'households', hid), {
    name: 'Mine',
    ownerUid: opts.ownerUid ?? uid,
    memberUids: opts.memberUids ?? [uid],
    inviteCode: null,
    createdAt: serverTimestamp(),
  });
  if (opts.member !== false) {
    batch.set(doc(db, 'households', hid, 'members', uid), {
      displayName: uid,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
  }
  if (opts.pointUser) batch.update(doc(db, 'users', uid), { householdId: hid });
  return batch.commit();
}

describe('joining', () => {
  it('works with a valid code, in one batch, and gives access', async () => {
    const dave = as('dave');
    await assertSucceeds(getDoc(doc(dave, 'invites', CODE)));
    await assertSucceeds(join(dave, 'dave', CODE));
    await assertSucceeds(getDocs(collection(dave, 'households', H, 'dishes')));
    await assertSucceeds(setDoc(doc(dave, 'households', H, 'plan', 'p'), { dishId: 'alice-dish' }));
  });

  it('fails with a wrong, missing or malformed code', async () => {
    const dave = as('dave');
    await assertFails(join(dave, 'dave', 'ZZZZZZZZ')); // no such invite
    await assertFails(join(dave, 'dave', 'DDDDDDDD')); // points at another household
    await assertFails(join(dave, 'dave', null)); // no joinCode
    await assertFails(join(dave, 'dave', 'k7m29qxp')); // lower case
    await assertFails(join(dave, 'dave', 'K7M2-9QXP')); // formatted, not normalized
    await assertFails(join(dave, 'dave', 'K7M29QX0')); // 0 is not in the alphabet
    await assertFails(join(dave, 'dave', 'K7M29QX')); // too short
  });

  it('fails with a code the owner has regenerated', async () => {
    const alice = as('alice');
    const batch = writeBatch(alice);
    batch.set(doc(alice, 'invites', 'NEWCQDE2'), { householdId: H });
    batch.set(doc(alice, 'households', H, 'private', 'invite'), { code: 'NEWCQDE2' });
    batch.delete(doc(alice, 'invites', CODE));
    await assertSucceeds(batch.commit());

    await assertFails(join(as('dave'), 'dave', CODE));
    await assertSucceeds(join(as('dave'), 'dave', 'NEWCQDE2'));
  });

  it('fails when the household already has 10 members', async () => {
    const eight = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'];
    await seed((db) =>
      updateDoc(doc(db, 'households', H), { memberUids: ['alice', 'bob', ...eight] }),
    );
    await assertFails(join(as('dave'), 'dave', CODE));

    await seed((db) =>
      updateDoc(doc(db, 'households', H), { memberUids: ['alice', 'bob', ...eight.slice(1)] }),
    );
    await assertSucceeds(join(as('dave'), 'dave', CODE)); // the 10th
  });

  it('fails with a leftover member document that carries no valid code', async () => {
    await seed((db) =>
      setDoc(doc(db, 'households', H, 'members', 'dave'), { displayName: 'Dave', role: 'member' }),
    );
    await assertFails(join(as('dave'), 'dave', null, { member: false }));
  });

  it('fails when the batch does not create the member document', async () => {
    await assertFails(join(as('dave'), 'dave', CODE, { member: false }));
  });

  it('cannot add anyone but yourself', async () => {
    const dave = as('dave');
    await assertFails(updateDoc(doc(dave, 'households', H), { memberUids: arrayUnion('erin') }));
    await assertFails(
      setDoc(doc(dave, 'households', H, 'members', 'erin'), {
        displayName: 'Erin',
        role: 'member',
        joinCode: CODE,
      }),
    );
    // Yourself plus someone else.
    const batch = writeBatch(dave);
    batch.set(doc(dave, 'households', H, 'members', 'dave'), {
      displayName: 'Dave',
      role: 'member',
      joinCode: CODE,
    });
    batch.update(doc(dave, 'households', H), { memberUids: arrayUnion('dave', 'erin') });
    await assertFails(batch.commit());
    // A member adding a friend.
    await assertFails(
      updateDoc(doc(as('bob'), 'households', H), { memberUids: arrayUnion('erin') }),
    );
  });

  it('cannot join as owner or twice', async () => {
    const dave = as('dave');
    const batch = writeBatch(dave);
    batch.set(doc(dave, 'households', H, 'members', 'dave'), {
      displayName: 'Dave',
      role: 'owner',
      joinCode: CODE,
    });
    batch.update(doc(dave, 'households', H), { memberUids: arrayUnion('dave') });
    await assertFails(batch.commit());
    await assertFails(join(as('bob'), 'bob', CODE));
  });
});

describe('leaving and removal', () => {
  it('a member can remove only their own uid', async () => {
    const bob = as('bob');
    await assertFails(updateDoc(doc(bob, 'households', H), { memberUids: ['bob'] }));
    await assertFails(remove(bob, 'alice'));
    await seed((db) => soloHousehold(db, 'bob'));
    await assertSucceeds(leave(bob, 'bob', 'bob'));
  });

  it('a member leaves back to their own household', async () => {
    await seed((db) => soloHousehold(db, 'bob'));
    const bob = as('bob');
    await assertSucceeds(leave(bob, 'bob', 'bob'));
    await assertFails(getDocs(collection(bob, 'households', H, 'dishes')));
  });

  it("a leaving member can't point at a household they don't belong to", async () => {
    await assertFails(leave(as('bob'), 'bob', 'dave'));
  });

  it('only the owner removes another member, and never themself', async () => {
    await seed((db) =>
      updateDoc(doc(db, 'households', H), { memberUids: ['alice', 'bob', 'carol'] }).then(() =>
        setDoc(doc(db, 'households', H, 'members', 'carol'), { displayName: 'C', role: 'member' }),
      ),
    );
    await assertFails(remove(as('bob'), 'carol'));
    await assertFails(remove(as('alice'), 'alice'));
    await assertFails(
      updateDoc(doc(as('alice'), 'households', H), { memberUids: arrayRemove('bob', 'carol') }),
    );
    await assertSucceeds(remove(as('alice'), 'carol'));
    await assertFails(getDocs(collection(as('carol'), 'households', H, 'plan')));
  });

  it('a removed member document can only go once the uid is out of memberUids', async () => {
    await assertFails(deleteDoc(doc(as('alice'), 'households', H, 'members', 'bob')));
    await assertFails(deleteDoc(doc(as('bob'), 'households', H, 'members', 'alice')));
  });

  it('the owner cannot leave while others remain', async () => {
    await assertFails(leave(as('alice'), 'alice', 'alice'));
  });

  it('the owner can leave as the last member', async () => {
    const dave = as('dave');
    const batch = writeBatch(dave);
    batch.set(doc(dave, 'households', 'dave_newhome0001'), {
      name: 'New',
      ownerUid: 'dave',
      memberUids: ['dave'],
      inviteCode: null,
    });
    batch.set(doc(dave, 'households', 'dave_newhome0001', 'members', 'dave'), {
      displayName: 'Dave',
      role: 'owner',
    });
    batch.update(doc(dave, 'households', 'dave'), { memberUids: arrayRemove('dave') });
    batch.delete(doc(dave, 'households', 'dave', 'members', 'dave'));
    batch.update(doc(dave, 'users', 'dave'), { householdId: 'dave_newhome0001' });
    await assertSucceeds(batch.commit());
  });
});

describe('transferring ownership', () => {
  it('works from the owner to an existing member, with the roles swapped', async () => {
    await assertSucceeds(transfer(as('alice'), 'alice', 'bob'));
    // Now Alice is a plain member and may leave; Bob can't.
    await assertFails(leave(as('bob'), 'bob', 'bob'));
    const alice = as('alice');
    await assertSucceeds(
      createHousehold(alice, 'alice', 'alice_fresh00001').then(() =>
        leave(alice, 'alice', 'alice_fresh00001'),
      ),
    );
  });

  it('fails without the role swap, to a non-member, or from a non-owner', async () => {
    await assertFails(transfer(as('alice'), 'alice', 'bob', { roles: false }));
    // Only the old owner demoted: the new owner's document must say owner too.
    const alice = as('alice');
    const half = writeBatch(alice);
    half.update(doc(alice, 'households', H), { ownerUid: 'bob' });
    half.update(doc(alice, 'households', H, 'members', 'alice'), { role: 'member' });
    await assertFails(half.commit());
    await assertFails(transfer(as('alice'), 'alice', 'dave'));
    await assertFails(transfer(as('bob'), 'alice', 'bob'));
    await assertFails(
      updateDoc(doc(as('alice'), 'households', H, 'members', 'bob'), { role: 'owner' }),
    );
  });
});

describe('member documents', () => {
  it('let a person change their own name, and nobody else’s', async () => {
    await assertSucceeds(
      updateDoc(doc(as('bob'), 'households', H, 'members', 'bob'), { displayName: 'Robert' }),
    );
    await assertFails(
      updateDoc(doc(as('bob'), 'households', H, 'members', 'alice'), { displayName: 'Al' }),
    );
    await assertFails(
      updateDoc(doc(as('alice'), 'households', H, 'members', 'bob'), { displayName: 'B' }),
    );
    await assertFails(
      updateDoc(doc(as('bob'), 'households', H, 'members', 'bob'), { joinCode: 'AAAAAAAA' }),
    );
  });
});

describe('invites', () => {
  it('can be read by exact id, never listed', async () => {
    await assertSucceeds(getDoc(doc(as('mallory'), 'invites', CODE)));
    await assertFails(getDocs(collection(as('mallory'), 'invites')));
    await assertFails(getDocs(collection(as('alice'), 'invites')));
    await assertFails(getDoc(doc(anon(), 'invites', CODE)));
  });

  it('are created and deleted only by the owner of their household', async () => {
    await assertSucceeds(setDoc(doc(as('alice'), 'invites', 'ABCDEFGH'), { householdId: H }));
    await assertFails(setDoc(doc(as('bob'), 'invites', 'ABCDEFGJ'), { householdId: H }));
    await assertFails(setDoc(doc(as('mallory'), 'invites', 'ABCDEFGK'), { householdId: H }));
    await assertFails(deleteDoc(doc(as('bob'), 'invites', CODE)));
    await assertFails(deleteDoc(doc(as('dave'), 'invites', CODE)));
    await assertFails(updateDoc(doc(as('alice'), 'invites', CODE), { householdId: 'dave' }));
    await assertSucceeds(deleteDoc(doc(as('alice'), 'invites', CODE)));
  });

  it('need a well-formed id and exactly { householdId }', async () => {
    const alice = as('alice');
    await assertFails(setDoc(doc(alice, 'invites', 'abcdefgh'), { householdId: H }));
    await assertFails(setDoc(doc(alice, 'invites', 'ABCDEFG1'), { householdId: H }));
    await assertFails(setDoc(doc(alice, 'invites', 'ABCDEFGHJ'), { householdId: H }));
    await assertFails(setDoc(doc(alice, 'invites', 'ABCDEFGH'), { householdId: H, extra: 1 }));
    await assertFails(setDoc(doc(alice, 'invites', 'ABCDEFGH'), {}));
  });

  it('private/invite is owner-only', async () => {
    await assertSucceeds(getDoc(doc(as('alice'), 'households', H, 'private', 'invite')));
    await assertSucceeds(
      setDoc(doc(as('alice'), 'households', H, 'private', 'invite'), { code: 'ABCDEFGH' }),
    );
    await assertFails(getDoc(doc(as('bob'), 'households', H, 'private', 'invite')));
    await assertFails(
      setDoc(doc(as('bob'), 'households', H, 'private', 'invite'), { code: 'ABCDEFGH' }),
    );
    await assertFails(getDoc(doc(as('mallory'), 'households', H, 'private', 'invite')));
    await assertFails(
      setDoc(doc(as('alice'), 'households', H, 'private', 'other'), { code: 'ABCDEFGH' }),
    );
  });
});

describe('users/{uid}.householdId', () => {
  it('can only point at a household the person belongs to', async () => {
    const dave = as('dave');
    await assertFails(updateDoc(doc(dave, 'users', 'dave'), { householdId: H }));
    await assertFails(updateDoc(doc(dave, 'users', 'dave'), { householdId: 'erin' }));
    await assertFails(updateDoc(doc(dave, 'users', 'dave'), { householdId: 'nowhere' }));
    await assertSucceeds(createHousehold(dave, 'dave', 'dave_newhome0002', { pointUser: true }));
    await assertSucceeds(updateDoc(doc(dave, 'users', 'dave'), { householdId: 'dave' }));
    await assertFails(setDoc(doc(as('mallory'), 'users', 'mallory'), { householdId: H }));
  });
});

describe('creating a household', () => {
  it('works for a new id when the caller is its sole owner-member', async () => {
    await assertSucceeds(createHousehold(as('dave'), 'dave', 'dave_abcdefghij12'));
    await assertSucceeds(getDoc(doc(as('dave'), 'households', 'dave_abcdefghij12')));
  });

  it('fails otherwise', async () => {
    const dave = as('dave');
    await assertFails(createHousehold(dave, 'dave', 'dave_abcdefghij13', { member: false }));
    await assertFails(
      createHousehold(dave, 'dave', 'dave_abcdefghij14', { memberUids: ['dave', 'erin'] }),
    );
    await assertFails(createHousehold(dave, 'dave', 'dave_abcdefghij15', { ownerUid: 'erin' }));
    // Ids that belong to someone else, or that could be someone's uid.
    await assertFails(createHousehold(dave, 'dave', 'erin_abcdefghij16'));
    await assertFails(createHousehold(dave, 'dave', 'mallory'));
    await assertFails(createHousehold(dave, 'dave', 'abcdefghij16'));
    // An existing household can't be "created" again.
    await assertFails(createHousehold(dave, 'dave', 'dave'));
  });
});

describe("someone else's dish", () => {
  const dish = () => doc(as('bob'), 'households', H, 'dishes', 'alice-dish');
  const twoLines = [
    { ingredientId: 'egg2', amount: 2, unit: null },
    { ingredientId: 'milk', amount: 200, unit: 'ml' },
  ];

  it('can be marked as cooked by any member', async () => {
    await assertSucceeds(updateDoc(dish(), { lastCookedAt: serverTimestamp() }));
  });

  it('can have its ingredient ids rewritten when the line count stays the same', async () => {
    await assertSucceeds(updateDoc(dish(), { lines: twoLines }));
    await assertFails(updateDoc(dish(), { lines: twoLines.slice(0, 1) }));
    await assertFails(updateDoc(dish(), { lines: [...twoLines, twoLines[0]] }));
  });

  it('cannot be changed in any other way', async () => {
    await assertFails(updateDoc(dish(), { title: 'Bob pancakes' }));
    await assertFails(updateDoc(dish(), { lastCookedAt: serverTimestamp(), title: 'x' }));
    await assertFails(updateDoc(dish(), { lines: twoLines, notes: 'x' }));
    await assertFails(deleteDoc(dish()));
    await assertFails(
      updateDoc(doc(as('dave'), 'households', H, 'dishes', 'alice-dish'), {
        lastCookedAt: serverTimestamp(),
      }),
    );
  });
});
