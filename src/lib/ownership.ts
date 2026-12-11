/*
 * Dish ownership in a shared household. Pure: no React, no Firebase.
 */
import type { Dish } from '../types';

/**
 * Whether `uid` may edit or delete the dish: they own it, or its owner is no
 * longer a member. Mirrors the security rules (the rules are the real guard).
 */
export function canManageDish(
  dish: Pick<Dish, 'ownerUid'>,
  uid: string,
  memberUids: readonly string[],
): boolean {
  return dish.ownerUid === uid || !memberUids.includes(dish.ownerUid);
}

/** The new dish for "Duplicate": same content, never cooked. The caller becomes the owner. */
export function duplicateDishInput(dish: Dish) {
  return {
    title: `${dish.title} (copy)`,
    servings: dish.servings,
    categories: [...dish.categories],
    notes: dish.notes,
    prepLeadDays: dish.prepLeadDays,
    lines: dish.lines.map((l) => ({ ...l })),
    photoUrl: dish.photoUrl ?? null,
    photoPath: dish.photoPath ?? null,
  };
}

/** Everyone who owns a dish, once each, sorted by name (members' current names win). */
export function collectOwners(
  dishes: readonly Pick<Dish, 'ownerUid' | 'ownerName'>[],
  members: readonly { uid: string; displayName: string }[],
): { uid: string; name: string }[] {
  const names = new Map(members.map((m) => [m.uid, m.displayName]));
  const owners = new Map<string, string>();
  for (const d of dishes) {
    if (!owners.has(d.ownerUid)) owners.set(d.ownerUid, names.get(d.ownerUid) ?? d.ownerName);
  }
  return [...owners]
    .map(([uid, name]) => ({ uid, name }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/** Who planned an entry: a member's name, "you", "a former member", or null when unknown. */
export function addedByName(
  addedByUid: string | undefined,
  myUid: string,
  members: readonly { uid: string; displayName: string }[],
): string | null {
  if (!addedByUid) return null;
  if (addedByUid === myUid) return 'you';
  return members.find((m) => m.uid === addedByUid)?.displayName ?? 'a former member';
}
