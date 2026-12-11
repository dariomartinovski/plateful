import { createContext, useContext } from 'react';

import { displayNameFor } from '../../lib/household';
import { canManageDish } from '../../lib/ownership';
import type { Household, Member } from '../../types';
import { useAuth } from '../auth/AuthContext';

export interface HouseholdState {
  /** The household all shared data is read from and written to. */
  householdId: string | null;
  household: Household | null;
  /** The signed-in person's member document in that household. */
  member: Member | null;
  /** Everyone in the household (live). */
  members: Member[];
  loading: boolean;
  error: Error | null;
}

export const HouseholdContext = createContext<HouseholdState | null>(null);

const OUTSIDE: HouseholdState = {
  householdId: null,
  household: null,
  member: null,
  members: [],
  loading: false,
  error: null,
};

/** The current household (empty outside <HouseholdProvider>, e.g. before sign-in). */
export function useHousehold(): HouseholdState {
  return useContext(HouseholdContext) ?? OUTSIDE;
}

/** The current household's id, or null when there is none yet. */
export function useHouseholdId(): string | null {
  return useHousehold().householdId;
}

/**
 * The signed-in person as a dish owner / plan author: their uid and name
 * (the member document's name, else the account's).
 */
export function useCurrentPerson(): { uid: string; name: string } | null {
  const { user } = useAuth();
  const { member } = useHousehold();
  if (!user) return null;
  return { uid: user.uid, name: member?.displayName ?? displayNameFor(user) };
}

/** True when the household has more than one member: owner labels are shown only then. */
export function useIsShared(): boolean {
  return (useHousehold().household?.memberUids.length ?? 0) > 1;
}

/** True when the signed-in person owns the household. */
export function useIsHouseholdOwner(): boolean {
  const { user } = useAuth();
  const { household } = useHousehold();
  return !!user && household?.ownerUid === user.uid;
}

/**
 * Whether the signed-in person may edit or delete this dish: they own it, or
 * its owner is no longer a member (mirrors the security rules).
 */
export function useCanManageDish(): (dish: { ownerUid: string }) => boolean {
  const { user } = useAuth();
  const { household } = useHousehold();
  return (dish) => !!user && canManageDish(dish, user.uid, household?.memberUids ?? []);
}
