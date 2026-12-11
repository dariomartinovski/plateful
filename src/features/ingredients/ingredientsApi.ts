import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

import { db } from '../../lib/db';
import type { DishLinesUpdate } from '../../lib/ingredients';
import { stripUndefined, type CreateResult } from '../../lib/firestore';
import { householdCollection } from '../../lib/paths';
import type { Ingredient, WithoutId } from '../../types';
import { findIngredientByName, normalizeName } from './ingredientNames';

export type NewIngredient = Pick<Ingredient, 'name'> &
  Partial<Pick<Ingredient, 'isStaple' | 'inPantry'>>;
export type IngredientPatch = Partial<Pick<Ingredient, 'name' | 'isStaple' | 'inPantry'>>;

const ingredientDoc = (hid: string, id: string) => doc(householdCollection(hid, 'ingredients'), id);

export function addIngredient(hid: string, input: NewIngredient): CreateResult {
  const ref = doc(householdCollection(hid, 'ingredients'));
  const data: WithoutId<Ingredient> = {
    name: input.name.trim(),
    nameLower: normalizeName(input.name),
    isStaple: input.isStaple ?? false,
    inPantry: input.inPantry ?? false,
  };
  return { id: ref.id, done: setDoc(ref, data) };
}

/**
 * Returns the id of the ingredient with this name (ignoring case and
 * whitespace), creating it first if none of `existing` matches. This is how
 * duplicate ingredient names are prevented.
 */
export function ensureIngredient(
  hid: string,
  name: string,
  existing: readonly Ingredient[],
): { id: string; created: boolean } {
  const match = findIngredientByName(existing, name);
  if (match) return { id: match.id, created: false };
  const { id, done } = addIngredient(hid, { name });
  done.catch((error) => console.error('Could not save ingredient', error));
  return { id, created: true };
}

/** Updates fields; keeps nameLower in sync when the name changes. */
export function updateIngredient(hid: string, id: string, patch: IngredientPatch): Promise<void> {
  const data: Partial<WithoutId<Ingredient>> = { ...patch };
  if (patch.name !== undefined) {
    data.name = patch.name.trim();
    data.nameLower = normalizeName(patch.name);
  }
  return updateDoc(ingredientDoc(hid, id), stripUndefined(data));
}

export function deleteIngredient(hid: string, id: string): Promise<void> {
  return deleteDoc(ingredientDoc(hid, id));
}

/** Sets "I have it" for many ingredients at once (batched, 400 per batch). */
export async function setPantry(
  hid: string,
  ids: readonly string[],
  inPantry: boolean,
): Promise<void> {
  for (let i = 0; i < ids.length; i += 400) {
    const batch = writeBatch(db);
    for (const id of ids.slice(i, i + 400)) batch.update(ingredientDoc(hid, id), { inPantry });
    await batch.commit();
  }
}

/**
 * Merges one ingredient into another in a single batched write: every dish
 * update from planMerge() is applied and the source ingredient is deleted.
 * All or nothing.
 */
export function mergeIngredient(
  hid: string,
  sourceId: string,
  updates: readonly DishLinesUpdate[],
): Promise<void> {
  if (updates.length > 490) throw new Error('Too many dishes to merge in one go.');
  const batch = writeBatch(db);
  for (const u of updates)
    batch.update(doc(householdCollection(hid, 'dishes'), u.dishId), { lines: u.lines });
  batch.delete(ingredientDoc(hid, sourceId));
  return batch.commit();
}
