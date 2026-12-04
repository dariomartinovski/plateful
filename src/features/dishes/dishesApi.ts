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
import { userCollection } from '../../lib/paths';
import type { Dish, IsoDate } from '../../types';

/** Fields the caller provides when creating a dish; the rest get defaults. */
export type NewDish = Pick<Dish, 'title'> &
  Partial<
    Pick<
      Dish,
      'servings' | 'categories' | 'notes' | 'prepLeadDays' | 'lines' | 'photoUrl' | 'photoPath'
    >
  >;
export type DishPatch = Partial<Omit<Dish, 'id' | 'createdAt'>>;

const dishDoc = (uid: string, id: string) => doc(userCollection(uid, 'dishes'), id);

export function addDish(uid: string, input: NewDish): CreateResult {
  const ref = doc(userCollection(uid, 'dishes'));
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
  };
  return { id: ref.id, done: setDoc(ref, data) };
}

export function updateDish(uid: string, id: string, patch: DishPatch): Promise<void> {
  return updateDoc(dishDoc(uid, id), stripUndefined(patch));
}

/** Deletes only the dish. Removing plan entries that use it is up to the caller. */
export function deleteDish(uid: string, id: string): Promise<void> {
  return deleteDoc(dishDoc(uid, id));
}

/**
 * Deletes a dish together with the plan entries that use it, in one batch so
 * it is all-or-nothing.
 */
export function deleteDishWithPlanEntries(
  uid: string,
  id: string,
  planEntryIds: readonly string[],
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(dishDoc(uid, id));
  for (const entryId of planEntryIds) batch.delete(doc(userCollection(uid, 'plan'), entryId));
  return batch.commit();
}

/** Records that the dish was cooked on the given day (stored as that day's local midnight). */
export function markDishCooked(uid: string, id: string, day: IsoDate): Promise<void> {
  return updateDoc(dishDoc(uid, id), { lastCookedAt: Timestamp.fromDate(fromIsoDate(day)) });
}
