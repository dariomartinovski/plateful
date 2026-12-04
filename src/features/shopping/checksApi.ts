import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

import { db } from '../../lib/db';
import { stripUndefined, type CreateResult } from '../../lib/firestore';
import { userCollection } from '../../lib/paths';
import { shoppingCheckId } from '../../lib/shopping';
import type { IsoDate, ShoppingCheck, WithoutId } from '../../types';

export type NewShoppingCheck = WithoutId<ShoppingCheck>;
export type ShoppingCheckPatch = Partial<WithoutId<ShoppingCheck>>;

const checkDoc = (uid: string, id: string) => doc(userCollection(uid, 'checks'), id);

export function addCheck(uid: string, input: NewShoppingCheck): CreateResult {
  const ref = doc(userCollection(uid, 'checks'));
  const data: WithoutId<ShoppingCheck> = {
    ingredientId: input.ingredientId,
    rangeStart: input.rangeStart,
    rangeEnd: input.rangeEnd,
    checked: input.checked,
  };
  return { id: ref.id, done: setDoc(ref, data) };
}

export function updateCheck(uid: string, id: string, patch: ShoppingCheckPatch): Promise<void> {
  return updateDoc(checkDoc(uid, id), stripUndefined(patch));
}

export function deleteCheck(uid: string, id: string): Promise<void> {
  return deleteDoc(checkDoc(uid, id));
}

/**
 * Checks or unchecks an ingredient for a range. The document id is derived
 * from ingredient + range, so toggling always updates the same document.
 */
export function setCheck(
  uid: string,
  ingredientId: string,
  rangeStart: IsoDate,
  rangeEnd: IsoDate,
  checked: boolean,
): Promise<void> {
  const data: WithoutId<ShoppingCheck> = { ingredientId, rangeStart, rangeEnd, checked };
  return setDoc(checkDoc(uid, shoppingCheckId(ingredientId, rangeStart, rangeEnd)), data);
}

/** Deletes the given check documents in one batch (e.g. "Clear checks" for a range). */
export function clearChecks(uid: string, checkIds: readonly string[]): Promise<void> {
  const batch = writeBatch(db);
  for (const id of checkIds) batch.delete(checkDoc(uid, id));
  return batch.commit();
}
