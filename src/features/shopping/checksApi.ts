import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

import { db } from '../../lib/db';
import { stripUndefined, type CreateResult } from '../../lib/firestore';
import { householdCollection } from '../../lib/paths';
import { shoppingCheckId } from '../../lib/shopping';
import type { IsoDate, ShoppingCheck, WithoutId } from '../../types';

export type NewShoppingCheck = WithoutId<ShoppingCheck>;
export type ShoppingCheckPatch = Partial<WithoutId<ShoppingCheck>>;

const checkDoc = (hid: string, id: string) => doc(householdCollection(hid, 'checks'), id);

export function addCheck(hid: string, input: NewShoppingCheck): CreateResult {
  const ref = doc(householdCollection(hid, 'checks'));
  const data: WithoutId<ShoppingCheck> = {
    ingredientId: input.ingredientId,
    rangeStart: input.rangeStart,
    rangeEnd: input.rangeEnd,
    checked: input.checked,
  };
  return { id: ref.id, done: setDoc(ref, data) };
}

export function updateCheck(hid: string, id: string, patch: ShoppingCheckPatch): Promise<void> {
  return updateDoc(checkDoc(hid, id), stripUndefined(patch));
}

export function deleteCheck(hid: string, id: string): Promise<void> {
  return deleteDoc(checkDoc(hid, id));
}

/**
 * Checks or unchecks an ingredient for a range. The document id is derived
 * from ingredient + range, so toggling always updates the same document.
 */
export function setCheck(
  hid: string,
  ingredientId: string,
  rangeStart: IsoDate,
  rangeEnd: IsoDate,
  checked: boolean,
): Promise<void> {
  const data: WithoutId<ShoppingCheck> = { ingredientId, rangeStart, rangeEnd, checked };
  return setDoc(checkDoc(hid, shoppingCheckId(ingredientId, rangeStart, rangeEnd)), data);
}

/** Deletes the given check documents in one batch (e.g. "Clear checks" for a range). */
export function clearChecks(hid: string, checkIds: readonly string[]): Promise<void> {
  const batch = writeBatch(db);
  for (const id of checkIds) batch.delete(checkDoc(hid, id));
  return batch.commit();
}
