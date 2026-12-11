import { collection, doc } from 'firebase/firestore';

import { db } from './db';

/** Shared data lives under households/{householdId}/..., matching the security rules. */
export type HouseholdCollectionName = 'ingredients' | 'dishes' | 'plan' | 'checks';

export const householdDoc = (householdId: string) => doc(db, 'households', householdId);

export const householdCollection = (householdId: string, name: HouseholdCollectionName) =>
  collection(db, 'households', householdId, name);

export const memberDoc = (householdId: string, uid: string) =>
  doc(db, 'households', householdId, 'members', uid);

/** Shared settings: week start, meal slots, default shopping range. */
export const householdSettingsDoc = (householdId: string) =>
  doc(db, 'households', householdId, 'settings', 'main');

/** The person's own document: { displayName, householdId }. */
export const userDoc = (uid: string) => doc(db, 'users', uid);

/** The person's display preferences: showBreakdown, showStaples. */
export const personalSettingsDoc = (uid: string) => doc(db, 'users', uid, 'settings', 'personal');

export const membersCollection = (householdId: string) =>
  collection(db, 'households', householdId, 'members');
