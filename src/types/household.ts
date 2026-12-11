import type { Timestamp } from './common';

/** households/{householdId}: a group sharing dishes, ingredients, pantry, plan and list. */
export interface Household {
  id: string;
  name: string;
  /** The owner (the creator until ownership is transferred). */
  ownerUid: string;
  /** Everyone with access, at most 10. Changes only in the shapes the rules allow (join, leave, remove). */
  memberUids: string[];
  /** Unused, always null (kept for older documents). The code lives in private/invite and invites/{code}. */
  inviteCode: string | null;
  createdAt: Timestamp;
}

export type MemberRole = 'owner' | 'member';

/** households/{householdId}/members/{uid} */
export interface Member {
  /** The member's uid (the document id). */
  uid: string;
  displayName: string;
  role: MemberRole;
  joinedAt: Timestamp;
  /** The invite code used to join (checked by the rules); absent for owners who created the household. */
  joinCode?: string;
}

/** users/{uid}: the person's own document; it only points at their household. */
export interface Person {
  uid: string;
  displayName: string;
  householdId: string;
}
