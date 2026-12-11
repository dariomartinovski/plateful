import { describe, expect, it } from 'vitest';

import {
  buildBootstrapDocs,
  chooseReturnHousehold,
  displayNameFor,
  householdName,
  newHouseholdId,
  planBootstrap,
} from './household';

describe('householdName', () => {
  it('uses the first name: "<first name>\'s household"', () => {
    expect(householdName('Dario Martinovski')).toBe("Dario's household");
    expect(householdName('  Ana  ')).toBe("Ana's household");
  });
  it('falls back when there is no name', () => {
    expect(householdName('')).toBe('My household');
    expect(householdName('   ')).toBe('My household');
  });
});

describe('displayNameFor', () => {
  it('prefers the account name, then the e-mail name, then a placeholder', () => {
    expect(displayNameFor({ displayName: 'Dario M', email: 'd@example.com' })).toBe('Dario M');
    expect(displayNameFor({ displayName: null, email: 'dario.m@example.com' })).toBe('dario.m');
    expect(displayNameFor({ displayName: '  ', email: null })).toBe('Me');
  });
});

describe('planBootstrap', () => {
  it('creates everything for a brand-new user', () => {
    expect(planBootstrap({ userExists: false, householdExists: false })).toBe('createAll');
  });
  it('only creates the user document when the household already exists (migrated)', () => {
    expect(planBootstrap({ userExists: false, householdExists: true })).toBe('createUser');
  });
  it('does nothing for an existing user', () => {
    expect(planBootstrap({ userExists: true, householdExists: true })).toBe('none');
    expect(planBootstrap({ userExists: true, householdExists: false })).toBe('none');
  });
});

describe('buildBootstrapDocs', () => {
  it('builds the user, solo household (id = uid) and owner member documents', () => {
    const now = { at: 'server-time' };
    expect(buildBootstrapDocs({ uid: 'u1', displayName: 'Dario Martinovski' }, now)).toEqual({
      user: { displayName: 'Dario Martinovski', householdId: 'u1' },
      household: {
        name: "Dario's household",
        ownerUid: 'u1',
        memberUids: ['u1'],
        inviteCode: null,
        createdAt: now,
      },
      member: { displayName: 'Dario Martinovski', role: 'owner', joinedAt: now },
    });
  });
});

describe('chooseReturnHousehold', () => {
  const newId = () => 'me_abc123';

  it('returns to households/{uid} when the person is its only member and owner', () => {
    expect(chooseReturnHousehold('me', { ownerUid: 'me', memberUids: ['me'] }, newId)).toEqual({
      id: 'me',
      create: false,
    });
  });

  it('asks for a new household when the solo one is shared, owned by someone else, or gone', () => {
    const fresh = { id: 'me_abc123', create: true };
    expect(chooseReturnHousehold('me', { ownerUid: 'me', memberUids: ['me', 'x'] }, newId)).toEqual(
      fresh,
    );
    expect(chooseReturnHousehold('me', { ownerUid: 'x', memberUids: ['me'] }, newId)).toEqual(
      fresh,
    );
    expect(chooseReturnHousehold('me', { ownerUid: 'x', memberUids: ['x'] }, newId)).toEqual(fresh);
    expect(chooseReturnHousehold('me', null, newId)).toEqual(fresh);
  });
});

describe('newHouseholdId', () => {
  it('is "<uid>_<random>" so nobody can take an id meant for someone else', () => {
    expect(newHouseholdId('me', 'Ab3xYz9KLmNo')).toBe('me_Ab3xYz9KLmNo');
  });
});
