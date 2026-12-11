import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';

import { dish, line } from '../test/fixtures';
import { addedByName, canManageDish, collectOwners, duplicateDishInput } from './ownership';

describe('canManageDish', () => {
  const members = ['me', 'darko'];
  it('lets the owner manage their dish', () => {
    expect(canManageDish({ ownerUid: 'me' }, 'me', members)).toBe(true);
  });
  it("doesn't let another member manage it", () => {
    expect(canManageDish({ ownerUid: 'darko' }, 'me', members)).toBe(false);
  });
  it('lets any member manage a dish whose owner has left', () => {
    expect(canManageDish({ ownerUid: 'marko' }, 'me', members)).toBe(true);
  });
});

describe('duplicateDishInput', () => {
  it('copies the content as a new, never-cooked dish (owner and id come from the caller)', () => {
    const source = dish('d1', 'Pancakes', [line('egg', 2)], {
      servings: 4,
      categories: ['Breakfast'],
      notes: 'Fluffy',
      prepLeadDays: 1,
      ownerUid: 'darko',
      ownerName: 'Darko',
      lastCookedAt: Timestamp.fromMillis(1),
    });
    expect(duplicateDishInput(source)).toEqual({
      title: 'Pancakes (copy)',
      servings: 4,
      categories: ['Breakfast'],
      notes: 'Fluffy',
      prepLeadDays: 1,
      lines: [line('egg', 2)],
      photoUrl: null,
      photoPath: null,
    });
  });
});

describe('collectOwners', () => {
  it('lists each owner once, by name, with the current name of members', () => {
    const dishes = [
      dish('1', 'A', [], { ownerUid: 'darko', ownerName: 'Darko' }),
      dish('2', 'B', [], { ownerUid: 'ana', ownerName: 'Ana (old)' }),
      dish('3', 'C', [], { ownerUid: 'darko', ownerName: 'Darko' }),
    ];
    expect(collectOwners(dishes, [{ uid: 'ana', displayName: 'Ana' }])).toEqual([
      { uid: 'ana', name: 'Ana' },
      { uid: 'darko', name: 'Darko' },
    ]);
  });
});

describe('addedByName', () => {
  const members = [
    { uid: 'me', displayName: 'Dario' },
    { uid: 'darko', displayName: 'Darko' },
  ];
  it('names the member, "you", or a former member', () => {
    expect(addedByName('darko', 'me', members)).toBe('Darko');
    expect(addedByName('me', 'me', members)).toBe('you');
    expect(addedByName('gone', 'me', members)).toBe('a former member');
    expect(addedByName(undefined, 'me', members)).toBeNull();
  });
});
