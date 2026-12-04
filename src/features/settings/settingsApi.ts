import { deleteDoc, doc, setDoc, writeBatch } from 'firebase/firestore';

import { db } from '../../lib/db';
import { stripUndefined } from '../../lib/firestore';
import { settingsDoc, userCollection } from '../../lib/paths';
import type { SlotChanges } from '../../lib/slots';
import type { PlanEntry, Settings } from '../../types';

/** Creates or updates users/{uid}/settings/main, merging the given fields. */
export function saveSettings(uid: string, patch: Partial<Settings>): Promise<void> {
  return setDoc(settingsDoc(uid), stripUndefined(patch), { merge: true });
}

/** Deletes the settings document, so the app falls back to DEFAULT_SETTINGS. */
export function resetSettings(uid: string): Promise<void> {
  return deleteDoc(settingsDoc(uid));
}

/**
 * Saves the slot list. Plan entries in a renamed slot move to the new name;
 * entries in a removed slot are left untouched (the planner keeps showing
 * them under their old name), so no plan data is lost. Batched; with very
 * many entries it is split into several batches, entries first.
 */
export async function saveSlots(
  uid: string,
  changes: SlotChanges,
  entries: readonly Pick<PlanEntry, 'id' | 'slot'>[],
): Promise<void> {
  const renameTo = new Map(changes.renamed.map((r) => [r.from, r.to]));
  const moves = entries.filter((e) => renameTo.has(e.slot));
  for (let i = 0; i < moves.length; i += 400) {
    const batch = writeBatch(db);
    for (const e of moves.slice(i, i + 400))
      batch.update(doc(userCollection(uid, 'plan'), e.id), { slot: renameTo.get(e.slot) });
    if (i + 400 >= moves.length)
      batch.set(settingsDoc(uid), { slots: changes.slots }, { merge: true });
    await batch.commit();
  }
  if (moves.length === 0) await setDoc(settingsDoc(uid), { slots: changes.slots }, { merge: true });
}
