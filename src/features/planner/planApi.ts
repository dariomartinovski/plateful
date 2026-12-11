import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

import type { PlanChanges } from '../../lib/copyWeek';
import { db } from '../../lib/db';
import { stripUndefined, type CreateResult } from '../../lib/firestore';
import { householdCollection } from '../../lib/paths';
import type { PlanEntry, WithoutId } from '../../types';

export type NewPlanEntry = Pick<PlanEntry, 'date' | 'slot' | 'dishId'> &
  Partial<Pick<PlanEntry, 'servingsOverride'>>;
export type PlanEntryPatch = Partial<WithoutId<PlanEntry>>;

const planDoc = (hid: string, id: string) => doc(householdCollection(hid, 'plan'), id);

/** `addedByUid` is the signed-in member who plans it. */
export function addPlanEntry(hid: string, input: NewPlanEntry, addedByUid: string): CreateResult {
  const ref = doc(householdCollection(hid, 'plan'));
  const data: WithoutId<PlanEntry> = {
    date: input.date,
    slot: input.slot,
    dishId: input.dishId,
    servingsOverride: input.servingsOverride ?? null,
    addedByUid,
  };
  return { id: ref.id, done: setDoc(ref, data) };
}

export function updatePlanEntry(hid: string, id: string, patch: PlanEntryPatch): Promise<void> {
  return updateDoc(planDoc(hid, id), stripUndefined(patch));
}

export function deletePlanEntry(hid: string, id: string): Promise<void> {
  return deleteDoc(planDoc(hid, id));
}

/**
 * Applies deletes and creates in one batched write, so either all of them
 * happen or none do. Resolves when the server confirms (never while offline;
 * the local cache updates immediately either way).
 */
export function applyPlanChanges(
  hid: string,
  changes: PlanChanges,
  addedByUid: string,
): Promise<void> {
  const batch = writeBatch(db);
  for (const id of changes.deleteIds) batch.delete(planDoc(hid, id));
  for (const entry of changes.create)
    batch.set(doc(householdCollection(hid, 'plan')), { ...entry, addedByUid });
  return batch.commit();
}
