import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

import { fromIsoDate } from '../../lib/dates';
import { db } from '../../lib/db';
import { stripUndefined, type CreateResult } from '../../lib/firestore';
import { householdCollection } from '../../lib/paths';
import type { Dish, IsoDate } from '../../types';

/** Fields the caller provides when creating a dish; the rest get defaults. */
export type NewDish = Pick<Dish, 'title'> &
  Partial<
    Pick<
      Dish,
      'servings' | 'categories' | 'notes' | 'prepLeadDays' | 'lines' | 'photoUrl' | 'photoPath'
    >
  >;
/** ownerUid can never change (the rules reject it), so it is not part of a patch. */
export type DishPatch = Partial<Omit<Dish, 'id' | 'createdAt' | 'ownerUid'>>;

/** Who creates a dish: the signed-in member. */
export interface DishOwner {
  uid: string;
  name: string;
}

const dishDoc = (hid: string, id: string) => doc(householdCollection(hid, 'dishes'), id);

export function addDish(hid: string, owner: DishOwner, input: NewDish): CreateResult {
  const ref = doc(householdCollection(hid, 'dishes'));
  const data = {
    title: input.title.trim(),
    photoUrl: input.photoUrl ?? null,
    photoPath: input.photoPath ?? null,
    servings: input.servings ?? 2,
    categories: input.categories ?? [],
    notes: input.notes ?? '',
    prepLeadDays: input.prepLeadDays ?? 0,
    lines: input.lines ?? [],
    createdAt: serverTimestamp(),
    lastCookedAt: null as Timestamp | null,
    ownerUid: owner.uid,
    ownerName: owner.name,
  };
  return { id: ref.id, done: setDoc(ref, data) };
}

export function updateDish(hid: string, id: string, patch: DishPatch): Promise<void> {
  return updateDoc(dishDoc(hid, id), stripUndefined(patch));
}

/** Deletes only the dish. Removing plan entries that use it is up to the caller. */
export function deleteDish(hid: string, id: string): Promise<void> {
  return deleteDoc(dishDoc(hid, id));
}

/**
 * Deletes a dish together with the plan entries that use it, in one batch so
 * it is all-or-nothing.
 */
export function deleteDishWithPlanEntries(
  hid: string,
  id: string,
  planEntryIds: readonly string[],
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(dishDoc(hid, id));
  for (const entryId of planEntryIds) batch.delete(doc(householdCollection(hid, 'plan'), entryId));
  return batch.commit();
}

/** Records that the dish was cooked on the given day (stored as that day's local midnight). */
export function markDishCooked(hid: string, id: string, day: IsoDate): Promise<void> {
  return updateDoc(dishDoc(hid, id), { lastCookedAt: Timestamp.fromDate(fromIsoDate(day)) });
}
