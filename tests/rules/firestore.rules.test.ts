import { readFileSync } from 'node:fs';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  collection,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

/*
 * Household "h-alice" (id = Alice's uid): Alice owns it, Bob is a member,
 * Carol used to be a member (her dish is orphaned). Mallory is a stranger.
 */
const H = 'alice';
const SHARED = ['ingredients', 'plan', 'checks', 'settings'] as const;
const LEGACY = ['ingredients', 'dishes', 'plan', 'checks'] as const;

let env: RulesTestEnvironment;

const as = (uid: string): Firestore =>
  env.authenticatedContext(uid).firestore() as unknown as Firestore;
const anon = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;
const hDoc = (db: Firestore, ...path: string[]) => doc(db, 'households', H, ...path);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-plateful-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'households', H), {
      name: "Alice's household",
      ownerUid: 'alice',
      memberUids: ['alice', 'bob'],
      inviteCode: null,
    });
    await setDoc(hDoc(db, 'members', 'alice'), { displayName: 'Alice', role: 'owner' });
    await setDoc(hDoc(db, 'members', 'bob'), { displayName: 'Bob', role: 'member' });
    await setDoc(hDoc(db, 'ingredients', 'i1'), { name: 'Egg' });
    await setDoc(hDoc(db, 'plan', 'p1'), { date: '2026-12-07', slot: 'Lunch', dishId: 'd1' });
    await setDoc(hDoc(db, 'checks', 'c1'), { checked: true });
    await setDoc(hDoc(db, 'settings', 'main'), { weekStart: 1 });
    await setDoc(hDoc(db, 'dishes', 'alice-dish'), {
      title: 'Pancakes',
      ownerUid: 'alice',
      ownerName: 'Alice',
    });
    await setDoc(hDoc(db, 'dishes', 'bob-dish'), {
      title: 'Curry',
      ownerUid: 'bob',
      ownerName: 'Bob',
    });
    await setDoc(hDoc(db, 'dishes', 'orphan'), {
      title: 'Soup',
      ownerUid: 'carol',
      ownerName: 'Carol',
    });

    await setDoc(doc(db, 'users', 'alice'), { displayName: 'Alice', householdId: H });
    await setDoc(doc(db, 'users', 'alice', 'settings', 'personal'), { showStaples: true });
    await setDoc(doc(db, 'users', 'alice', 'settings', 'main'), { weekStart: 1 });
    for (const name of LEGACY) await setDoc(doc(db, 'users', 'alice', name, 'x'), { legacy: true });
    await setDoc(doc(db, 'inviteCodes', 'K7M29QXP'), { householdId: H });
  });
});

describe('a non-member', () => {
  it('cannot read or write the household or anything in it', async () => {
    for (const db of [as('mallory'), anon()]) {
      await assertFails(getDoc(doc(db, 'households', H)));
      await assertFails(getDoc(hDoc(db, 'members', 'alice')));
      await assertFails(getDocs(collection(db, 'households', H, 'members')));
      for (const name of [...SHARED, 'dishes']) {
        await assertFails(getDocs(collection(db, 'households', H, name)));
        await assertFails(setDoc(hDoc(db, name, 'new'), { x: 1, ownerUid: 'mallory' }));
      }
      await assertFails(updateDoc(hDoc(db, 'ingredients', 'i1'), { name: 'Hacked' }));
      await assertFails(deleteDoc(hDoc(db, 'plan', 'p1')));
    }
  });
});

describe('a member', () => {
  it('can read the household and its members', async () => {
    const db = as('bob');
    await assertSucceeds(getDoc(doc(db, 'households', H)));
    await assertSucceeds(getDocs(collection(db, 'households', H, 'members')));
  });

  it('can read and write ingredients, plan, checks and settings', async () => {
    const db = as('bob');
    for (const name of SHARED) {
      await assertSucceeds(getDocs(collection(db, 'households', H, name)));
      await assertSucceeds(setDoc(hDoc(db, name, 'new'), { x: 1 }));
      await assertSucceeds(updateDoc(hDoc(db, name, 'new'), { x: 2 }));
      await assertSucceeds(deleteDoc(hDoc(db, name, 'new')));
    }
  });

  it('cannot change memberUids, ownerUid, inviteCode or member documents', async () => {
    const bob = as('bob');
    await assertFails(
      updateDoc(doc(bob, 'households', H), { memberUids: ['alice', 'bob', 'eve'] }),
    );
    await assertFails(updateDoc(doc(bob, 'households', H), { ownerUid: 'bob' }));
    await assertFails(updateDoc(doc(bob, 'households', H), { name: 'Bob rules' }));
    await assertFails(setDoc(hDoc(bob, 'members', 'eve'), { displayName: 'Eve', role: 'member' }));
    await assertFails(updateDoc(hDoc(bob, 'members', 'bob'), { role: 'owner' }));
    await assertFails(deleteDoc(hDoc(bob, 'members', 'bob')));

    // The owner can't drop themself, change ownerUid without the role swap, or set inviteCode.
    const alice = as('alice');
    await assertFails(updateDoc(doc(alice, 'households', H), { memberUids: ['bob'] }));
    await assertFails(updateDoc(doc(alice, 'households', H), { ownerUid: 'bob' }));
    await assertFails(updateDoc(doc(alice, 'households', H), { inviteCode: 'AAAA1111' }));
    await assertFails(
      updateDoc(doc(alice, 'households', H), { name: 'New name', ownerUid: 'bob' }),
    );
    await assertFails(deleteDoc(hDoc(alice, 'members', 'bob')));
    await assertFails(deleteDoc(doc(alice, 'households', H)));
    await assertSucceeds(updateDoc(doc(alice, 'households', H), { name: 'The Smiths' }));
  });
});

describe('solo bootstrap', () => {
  const bootstrap = (db: Firestore, uid: string, hid = uid, members = [uid]) => {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid), { displayName: 'Dave', householdId: hid });
    batch.set(doc(db, 'households', hid), {
      name: "Dave's household",
      ownerUid: uid,
      memberUids: members,
      inviteCode: null,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'households', hid, 'members', uid), {
      displayName: 'Dave',
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    return batch.commit();
  };

  it('succeeds for your own uid, after checking that the household is missing', async () => {
    const dave = as('dave');
    await assertSucceeds(getDoc(doc(dave, 'households', 'dave')));
    await assertSucceeds(bootstrap(dave, 'dave'));
    await assertSucceeds(getDoc(doc(dave, 'households', 'dave')));
    await assertSucceeds(
      setDoc(doc(dave, 'households', 'dave', 'ingredients', 'i'), { name: 'Salt' }),
    );
  });

  it("fails for someone else's id or with extra members", async () => {
    const dave = as('dave');
    await assertFails(getDoc(doc(dave, 'households', 'erin')));
    await assertFails(bootstrap(dave, 'dave', 'erin'));
    await assertFails(bootstrap(dave, 'dave', 'dave', ['dave', 'erin']));
    await assertFails(
      setDoc(doc(dave, 'households', 'dave'), {
        name: 'x',
        ownerUid: 'erin',
        memberUids: ['dave'],
        inviteCode: null,
      }),
    );
    await assertFails(
      setDoc(doc(dave, 'households', 'dave'), {
        name: 'x',
        ownerUid: 'dave',
        memberUids: ['dave'],
        inviteCode: 'SNEAKY12',
      }),
    );
  });

  it('cannot be used to join or take over an existing household', async () => {
    const mallory = as('mallory');
    await assertFails(
      setDoc(hDoc(mallory, 'members', 'mallory'), { displayName: 'M', role: 'owner' }),
    );
    await assertFails(
      setDoc(doc(mallory, 'users', 'mallory'), { displayName: 'M', householdId: H }),
    );
    // Alice's household exists already: re-creating it is an update, which is refused.
    await assertFails(bootstrap(as('alice'), 'alice'));
  });
});

describe('dishes', () => {
  it('can be created only with yourself as owner', async () => {
    const bob = as('bob');
    await assertSucceeds(
      setDoc(hDoc(bob, 'dishes', 'new'), { title: 'Toast', ownerUid: 'bob', ownerName: 'Bob' }),
    );
    await assertFails(
      setDoc(hDoc(bob, 'dishes', 'new2'), {
        title: 'Toast',
        ownerUid: 'alice',
        ownerName: 'Alice',
      }),
    );
    await assertFails(setDoc(hDoc(bob, 'dishes', 'new3'), { title: 'Toast' }));
  });

  it('can be read by every member', async () => {
    await assertSucceeds(getDocs(collection(as('bob'), 'households', H, 'dishes')));
  });

  it('can be edited and deleted only by their owner', async () => {
    const bob = as('bob');
    await assertFails(updateDoc(hDoc(bob, 'dishes', 'alice-dish'), { title: 'Mine now' }));
    await assertFails(deleteDoc(hDoc(bob, 'dishes', 'alice-dish')));
    await assertSucceeds(updateDoc(hDoc(bob, 'dishes', 'bob-dish'), { title: 'Better curry' }));

    const alice = as('alice');
    await assertSucceeds(
      updateDoc(hDoc(alice, 'dishes', 'alice-dish'), { title: 'Fluffy pancakes' }),
    );
    await assertSucceeds(deleteDoc(hDoc(alice, 'dishes', 'alice-dish')));
  });

  it('can be edited and deleted by any member once the owner has left', async () => {
    const bob = as('bob');
    await assertSucceeds(updateDoc(hDoc(bob, 'dishes', 'orphan'), { title: 'Tomato soup' }));
    await assertSucceeds(deleteDoc(hDoc(bob, 'dishes', 'orphan')));
  });

  it('never change owner', async () => {
    await assertFails(updateDoc(hDoc(as('alice'), 'dishes', 'alice-dish'), { ownerUid: 'bob' }));
    await assertFails(updateDoc(hDoc(as('bob'), 'dishes', 'orphan'), { ownerUid: 'bob' }));
  });
});

describe('users/{uid}', () => {
  it('is private to its person', async () => {
    const bob = as('bob');
    await assertFails(getDoc(doc(bob, 'users', 'alice')));
    await assertFails(updateDoc(doc(bob, 'users', 'alice'), { displayName: 'Bob' }));
    await assertFails(getDoc(doc(bob, 'users', 'alice', 'settings', 'personal')));
    await assertFails(setDoc(doc(bob, 'users', 'alice', 'devices', 'd1'), { token: 't' }));
    await assertFails(getDoc(doc(anon(), 'users', 'alice')));
  });

  it('lets its person edit their name and personal data, but not their household', async () => {
    const alice = as('alice');
    await assertSucceeds(getDoc(doc(alice, 'users', 'alice')));
    await assertSucceeds(updateDoc(doc(alice, 'users', 'alice'), { displayName: 'Alice B' }));
    await assertFails(updateDoc(doc(alice, 'users', 'alice'), { householdId: 'bob' }));
    await assertFails(deleteDoc(doc(alice, 'users', 'alice')));
    await assertSucceeds(
      setDoc(doc(alice, 'users', 'alice', 'settings', 'personal'), { showBreakdown: true }),
    );
    await assertSucceeds(setDoc(doc(alice, 'users', 'alice', 'devices', 'd1'), { token: 't' }));
  });

  it('keeps the pre-household data read-only', async () => {
    const alice = as('alice');
    for (const name of LEGACY) {
      await assertSucceeds(getDoc(doc(alice, 'users', 'alice', name, 'x')));
      await assertSucceeds(getDocs(collection(alice, 'users', 'alice', name)));
      await assertFails(setDoc(doc(alice, 'users', 'alice', name, 'y'), { x: 1 }));
      await assertFails(updateDoc(doc(alice, 'users', 'alice', name, 'x'), { x: 1 }));
      await assertFails(deleteDoc(doc(alice, 'users', 'alice', name, 'x')));
    }
    await assertSucceeds(getDoc(doc(alice, 'users', 'alice', 'settings', 'main')));
    await assertFails(setDoc(doc(alice, 'users', 'alice', 'settings', 'main'), { weekStart: 0 }));
    await assertFails(getDoc(doc(as('bob'), 'users', 'alice', 'dishes', 'x')));
  });
});

describe('inviteCodes', () => {
  it('is closed to every client', async () => {
    for (const db of [as('alice'), as('mallory')]) {
      await assertFails(getDoc(doc(db, 'inviteCodes', 'K7M29QXP')));
      await assertFails(setDoc(doc(db, 'inviteCodes', 'NEWCODE1'), { householdId: H }));
    }
  });
});

describe('everything else', () => {
  it('is denied', async () => {
    await assertFails(getDoc(doc(as('alice'), 'other', 'x')));
    await assertFails(setDoc(doc(as('alice'), 'other', 'x'), { a: 1 }));
  });
});
