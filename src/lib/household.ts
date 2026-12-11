/*
 * Solo household bootstrap. Pure: no React, no Firebase (the timestamp value,
 * e.g. serverTimestamp(), is passed in).
 */

/** "<first name>'s household", or "My household" without a name. */
export function householdName(displayName: string): string {
  const first = displayName.trim().split(/\s+/)[0];
  return first ? `${first}'s household` : 'My household';
}

/** The name to show for a person: account name, else the part of the e-mail before @. */
export function displayNameFor(user: { displayName: string | null; email: string | null }): string {
  const name = user.displayName?.trim();
  if (name) return name;
  const fromEmail = user.email?.split('@')[0]?.trim();
  return fromEmail || 'Me';
}

export type BootstrapPlan = 'none' | 'createUser' | 'createAll';

/**
 * What to create after sign-in. A user document means the person is set up.
 * A household with the person's uid but no user document was made by the
 * migration: only the user document is missing.
 */
export function planBootstrap(state: {
  userExists: boolean;
  householdExists: boolean;
}): BootstrapPlan {
  if (state.userExists) return 'none';
  return state.householdExists ? 'createUser' : 'createAll';
}

/** The three documents of a new solo household, whose id is the person's uid. */
export function buildBootstrapDocs<T>(person: { uid: string; displayName: string }, timestamp: T) {
  const { uid, displayName } = person;
  return {
    user: { displayName, householdId: uid },
    household: {
      name: householdName(displayName),
      ownerUid: uid,
      memberUids: [uid],
      inviteCode: null,
      createdAt: timestamp,
    },
    member: { displayName, role: 'owner' as const, joinedAt: timestamp },
  };
}

/** A fresh personal household id: "<uid>_<random>" (the rules accept only these and the uid). */
export function newHouseholdId(uid: string, random: string): string {
  return `${uid}_${random}`;
}

/**
 * Where a person goes after leaving or being removed: their solo household
 * households/{uid} when they are still its only member and owner, otherwise a
 * new household (the solo one is null when missing or unreadable).
 */
export function chooseReturnHousehold(
  uid: string,
  soloHousehold: { ownerUid: string; memberUids: readonly string[] } | null,
  newId: () => string,
): { id: string; create: boolean } {
  const usable =
    soloHousehold?.ownerUid === uid &&
    soloHousehold.memberUids.length === 1 &&
    soloHousehold.memberUids[0] === uid;
  return usable ? { id: uid, create: false } : { id: newId(), create: true };
}
