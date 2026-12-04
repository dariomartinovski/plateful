import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

import type { PlanChanges } from '../../lib/copyWeek';
import { db } from '../../lib/db';
import { stripUndefined, type CreateResult } from '../../lib/firestore';
import { userCollection } from '../../lib/paths';
import type { PlanEntry, WithoutId } from '../../types';

export type NewPlanEntry = Pick<PlanEntry, 'date' | 'slot' | 'dishId'> &
  Partial<Pick<PlanEntry, 'servingsOverride'>>;
export type PlanEntryPatch = Partial<WithoutId<PlanEntry>>;

const planDoc = (uid: string, id: string) => doc(userCollection(uid, 'plan'), id);

export function addPlanEntry(uid: string, input: NewPlanEntry): CreateResult {
  const ref = doc(userCollection(uid, 'plan'));
  const data: WithoutId<PlanEntry> = {
    date: input.date,
    slot: input.slot,
    dishId: input.dishId,
    servingsOverride: input.servingsOverride ?? null,
  };
  return { id: ref.id, done: setDoc(ref, data) };
}

export function updatePlanEntry(uid: string, id: string, patch: PlanEntryPatch): Promise<void> {
  return updateDoc(planDoc(uid, id), stripUndefined(patch));
}

export function deletePlanEntry(uid: string, id: string): Promise<void> {
  return deleteDoc(planDoc(uid, id));
}

/**
 * Applies deletes and creates in one batched write, so either all of them
 * happen or none do. Resolves when the server confirms (never while offline;
 * the local cache updates immediately either way).
 */
export function applyPlanChanges(uid: string, changes: PlanChanges): Promise<void> {
  const batch = writeBatch(db);
  for (const id of changes.deleteIds) batch.delete(planDoc(uid, id));
  for (const entry of changes.create) batch.set(doc(userCollection(uid, 'plan')), entry);
  return batch.commit();
}
