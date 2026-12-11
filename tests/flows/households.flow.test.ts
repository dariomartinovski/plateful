import { readFileSync } from 'node:fs';

import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  JOIN_FAILED,
  JoinError,
  copyMyDishes,
  createOrRegenerateInvite,
  joinHousehold,
  leaveHousehold,
  removeMember,
  returnAfterRemoval,
  transferOwnership,
} from '../../src/features/household/ops';

/*
 * The app's own membership operations, run as two (or more) signed-in people
 * against the Firestore emulator with the real security rules.
 */
let env: RulesTestEnvironment;

const as = (uid: string): Firestore =>
  env.authenticatedContext(uid).firestore() as unknown as Firestore;
const admin = async <T>(fn: (db: Firestore) => Promise<T>): Promise<T> => {
  let result!: T;
  await env.withSecurityRulesDisabled(async (ctx) => {
    result = await fn(ctx.firestore() as unknown as Firestore);
  });
  return result;
};
const person = (uid: string) => ({ uid, displayName: uid[0].toUpperCase() + uid.slice(1) });

async function names(db: Firestore, path: string, field = 'title'): Promise<string[]> {
  const snap = await getDocs(collection(db, path));
  return snap.docs.map((d) => d.get(field) as string).sort();
}
const userHousehold = (uid: string) =>
  admin(async (db) => (await getDoc(doc(db, 'users', uid))).get('householdId') as string);

/** A solo household as the app's first sign-in creates it, with some data. */
async function soloWithData(
  uid: string,
  ingredients: Record<string, string>,
  dishes: Record<string, string[]>,
) {
  await admin(async (db) => {
    await setDoc(doc(db, 'households', uid), {
      name: `${uid}'s household`,
      ownerUid: uid,
      memberUids: [uid],
      inviteCode: null,
    });
    await setDoc(doc(db, 'households', uid, 'members', uid), { displayName: uid, role: 'owner' });
    await setDoc(doc(db, 'users', uid), { displayName: uid, householdId: uid });
    for (const [id, name] of Object.entries(ingredients)) {
      await setDoc(doc(db, 'households', uid, 'ingredients', id), {
        name,
        nameLower: name.trim().toLowerCase(),
        isStaple: name === 'Salt',
        inPantry: false,
      });
    }
    for (const [title, ingredientIds] of Object.entries(dishes)) {
      await setDoc(doc(db, 'households', uid, 'dishes', `${uid}-${title}`), {
        title,
        ownerUid: uid,
        ownerName: uid,
        lastCookedAt: null,
        lines: ingredientIds.map((ingredientId) => ({ ingredientId, amount: 1, unit: null })),
      });
    }
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-plateful-flows',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  // Alice: Egg, Milk; Pancakes. Bob: egg (other case/spacing), Basil, Salt; Pesto, Omelette.
  await soloWithData('alice', { a1: 'Egg', a2: 'Milk' }, { Pancakes: ['a1', 'a2'] });
  await soloWithData(
    'bob',
    { b1: ' EGG ', b2: 'Basil', b3: 'Salt' },
    { Pesto: ['b2', 'b3'], Omelette: ['b1', 'b3'] },
  );
});

describe('joining', () => {
  it('with a code, bringing dishes: ingredients matched by name, the old household untouched', async () => {
    const code = await createOrRegenerateInvite(as('alice'), 'alice');
    const bob = as('bob');
    const result = await joinHousehold(bob, person('bob'), 'bob', code.toLowerCase(), true);

    expect(result).toEqual({ householdId: 'alice', copyError: null });
    expect(await userHousehold('bob')).toBe('alice');
    expect(await names(bob, 'households/alice/dishes')).toEqual(['Omelette', 'Pancakes', 'Pesto']);
    expect(await names(bob, 'households/alice/ingredients', 'name')).toEqual([
      'Basil',
      'Egg',
      'Milk',
      'Salt',
    ]);
    const omelette = await getDoc(doc(bob, 'households/alice/dishes/bob-Omelette'));
    expect(omelette.get('ownerUid')).toBe('bob');
    expect(omelette.get('lines')[0].ingredientId).toBe('a1'); // Alice's Egg
    // Bob's own household is still there, as it was.
    expect(await names(bob, 'households/bob/dishes')).toEqual(['Omelette', 'Pesto']);
    expect((await getDoc(doc(bob, 'households/alice/members/bob'))).data()).toMatchObject({
      role: 'member',
      joinCode: code,
    });
  });

  it('without dishes', async () => {
    const code = await createOrRegenerateInvite(as('alice'), 'alice');
    await joinHousehold(as('bob'), person('bob'), 'bob', code, false);
    expect(await names(as('alice'), 'households/alice/dishes')).toEqual(['Pancakes']);
  });

  it('copying again (Retry) changes nothing', async () => {
    const code = await createOrRegenerateInvite(as('alice'), 'alice');
    const bob = as('bob');
    await joinHousehold(bob, person('bob'), 'bob', code, true);
    expect(await copyMyDishes(bob, 'bob', 'bob', 'alice')).toBe(2);
    expect(await names(bob, 'households/alice/dishes')).toEqual(['Omelette', 'Pancakes', 'Pesto']);
    expect(await names(bob, 'households/alice/ingredients', 'name')).toHaveLength(4);
  });

  it('fails with one message for a wrong, malformed or regenerated code', async () => {
    const alice = as('alice');
    const old = await createOrRegenerateInvite(alice, 'alice');
    const fresh = await createOrRegenerateInvite(alice, 'alice', old);
    const bob = as('bob');
    for (const bad of ['ZZZZZZZZ', 'nope', '', old]) {
      await expect(joinHousehold(bob, person('bob'), 'bob', bad, true)).rejects.toThrow(
        JOIN_FAILED,
      );
    }
    expect(await userHousehold('bob')).toBe('bob');
    await joinHousehold(bob, person('bob'), 'bob', fresh, false);
    expect(await userHousehold('bob')).toBe('alice');
  });

  it('fails when the household has 10 members', async () => {
    const code = await createOrRegenerateInvite(as('alice'), 'alice');
    const others = Array.from({ length: 9 }, (_, i) => `m${i}`);
    await admin((db) =>
      updateDoc(doc(db, 'households/alice'), { memberUids: ['alice', ...others] }),
    );
    await expect(joinHousehold(as('bob'), person('bob'), 'bob', code, false)).rejects.toThrow(
      JoinError,
    );
    expect(await userHousehold('bob')).toBe('bob');
  });

  it('is refused while your own household has other members', async () => {
    const code = await createOrRegenerateInvite(as('alice'), 'alice');
    await joinHousehold(as('bob'), person('bob'), 'bob', code, false);
    await soloWithData('carol', {}, {});
    const carolCode = await createOrRegenerateInvite(as('carol'), 'carol');
    await expect(
      joinHousehold(as('alice'), person('alice'), 'alice', carolCode, false),
    ).rejects.toThrow('Leave your current household');
  });
});

describe('leaving', () => {
  async function bobJoinsAndAddsADish() {
    const code = await createOrRegenerateInvite(as('alice'), 'alice');
    const bob = as('bob');
    await joinHousehold(bob, person('bob'), 'bob', code, false);
    await setDoc(doc(bob, 'households/alice/dishes/bob-new'), {
      title: 'Shared curry',
      ownerUid: 'bob',
      ownerName: 'Bob',
      lastCookedAt: null,
      lines: [{ ingredientId: 'a2', amount: 1, unit: null }],
    });
    return bob;
  }

  it('with a copy: dishes go home too and also stay in the household', async () => {
    const bob = await bobJoinsAndAddsADish();
    expect(await leaveHousehold(bob, person('bob'), 'alice', true)).toBe('bob');
    expect(await userHousehold('bob')).toBe('bob');
    expect(await names(bob, 'households/bob/dishes')).toEqual([
      'Omelette',
      'Pesto',
      'Shared curry',
    ]);
    expect(await names(bob, 'households/bob/ingredients', 'name')).toContain('Milk');
    expect(await names(as('alice'), 'households/alice/dishes')).toEqual([
      'Pancakes',
      'Shared curry',
    ]);
    await expect(getDocs(collection(bob, 'households/alice/plan'))).rejects.toThrow();
  });

  it('without a copy', async () => {
    const bob = await bobJoinsAndAddsADish();
    await leaveHousehold(bob, person('bob'), 'alice', false);
    expect(await names(bob, 'households/bob/dishes')).toEqual(['Omelette', 'Pesto']);
    const household = await getDoc(doc(as('alice'), 'households/alice'));
    expect(household.get('memberUids')).toEqual(['alice']);
    expect((await getDoc(doc(as('alice'), 'households/alice/members/bob'))).exists()).toBe(false);
  });
});

describe('removal', () => {
  it('takes the member out; their app then returns them home', async () => {
    const code = await createOrRegenerateInvite(as('alice'), 'alice');
    const bob = as('bob');
    await joinHousehold(bob, person('bob'), 'bob', code, true);
    await removeMember(as('alice'), 'alice', 'bob');

    await expect(getDocs(collection(bob, 'households/alice/dishes'))).rejects.toThrow();
    expect(await userHousehold('bob')).toBe('alice'); // until Bob's app notices
    expect(await returnAfterRemoval(bob, person('bob'))).toBe('bob');
    expect(await userHousehold('bob')).toBe('bob');
    // Bob's brought dishes stay with Alice's household.
    expect(await names(as('alice'), 'households/alice/dishes')).toEqual([
      'Omelette',
      'Pancakes',
      'Pesto',
    ]);
  });
});

describe('transfer', () => {
  it('then the old owner leaves into a NEW personal household', async () => {
    // Alice joins Bob's household (households/bob).
    const code = await createOrRegenerateInvite(as('bob'), 'bob');
    await joinHousehold(as('alice'), person('alice'), 'alice', code, false);
    const bob = as('bob');

    // The owner can't leave while Alice is there; nothing is left behind.
    await expect(leaveHousehold(bob, person('bob'), 'bob', false)).rejects.toThrow();
    expect(await userHousehold('bob')).toBe('bob');

    await transferOwnership(bob, 'bob', 'bob', 'alice');
    expect((await getDoc(doc(bob, 'households/bob'))).get('ownerUid')).toBe('alice');
    expect((await getDoc(doc(bob, 'households/bob/members/alice'))).get('role')).toBe('owner');
    expect((await getDoc(doc(bob, 'households/bob/members/bob'))).get('role')).toBe('member');

    // households/bob is Alice's now, so Bob gets a new one, with a copy of his dishes.
    const home = await leaveHousehold(bob, person('bob'), 'bob', true);
    expect(home).toMatch(/^bob_[A-Za-z0-9]{20}$/);
    expect(await userHousehold('bob')).toBe(home);
    const fresh = await getDoc(doc(bob, 'households', home));
    expect(fresh.data()).toMatchObject({
      ownerUid: 'bob',
      memberUids: ['bob'],
      name: "Bob's household",
    });
    expect(await names(bob, `households/${home}/dishes`)).toEqual(['Omelette', 'Pesto']);
    // Alice keeps the household and Bob's dishes in it.
    expect(await names(as('alice'), 'households/bob/dishes')).toEqual(['Omelette', 'Pesto']);
  });

  it('only from the owner to an existing member', async () => {
    const code = await createOrRegenerateInvite(as('alice'), 'alice');
    await joinHousehold(as('bob'), person('bob'), 'bob', code, false);
    await expect(transferOwnership(as('bob'), 'alice', 'alice', 'bob')).rejects.toThrow();
    await expect(transferOwnership(as('alice'), 'alice', 'alice', 'carol')).rejects.toThrow();
  });
});
