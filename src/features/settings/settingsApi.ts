import { doc, setDoc, writeBatch } from 'firebase/firestore';

import { db } from '../../lib/db';
import { stripUndefined } from '../../lib/firestore';
import { householdCollection, householdSettingsDoc, personalSettingsDoc } from '../../lib/paths';
import { splitSettingsPatch } from '../../lib/settingsSplit';
import type { SlotChanges } from '../../lib/slots';
import type { PlanEntry, Settings } from '../../types';

/** Where settings are saved: shared ones in the household, display ones for the person. */
export interface SettingsTarget {
  householdId: string;
  uid: string;
}

/**
 * Saves a change, merging into households/{hid}/settings/main (week start,
 * slots, default range) and/or users/{uid}/settings/personal (breakdown,
 * staples). Documents are created on first save; until then defaults apply.
 */
export async function saveSettings(
  target: SettingsTarget,
  patch: Partial<Settings>,
): Promise<void> {
  const { household, personal } = splitSettingsPatch(patch);
  await Promise.all([
    household &&
      setDoc(householdSettingsDoc(target.householdId), stripUndefined(household), { merge: true }),
    personal && setDoc(personalSettingsDoc(target.uid), stripUndefined(personal), { merge: true }),
  ]);
}

/**
 * Saves the slot list. Plan entries in a renamed slot move to the new name;
 * entries in a removed slot are left untouched (the planner keeps showing
 * them under their old name), so no plan data is lost. Batched; with very
 * many entries it is split into several batches, entries first.
 */
export async function saveSlots(
  hid: string,
  changes: SlotChanges,
  entries: readonly Pick<PlanEntry, 'id' | 'slot'>[],
): Promise<void> {
  const renameTo = new Map(changes.renamed.map((r) => [r.from, r.to]));
  const moves = entries.filter((e) => renameTo.has(e.slot));
  for (let i = 0; i < moves.length; i += 400) {
    const batch = writeBatch(db);
    for (const e of moves.slice(i, i + 400))
      batch.update(doc(householdCollection(hid, 'plan'), e.id), { slot: renameTo.get(e.slot) });
    if (i + 400 >= moves.length)
      batch.set(householdSettingsDoc(hid), { slots: changes.slots }, { merge: true });
    await batch.commit();
  }
  if (moves.length === 0)
    await setDoc(householdSettingsDoc(hid), { slots: changes.slots }, { merge: true });
}
