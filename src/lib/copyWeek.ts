import type { PlanEntry, WithoutId } from '../types';
import { addDays } from './dates';

export type CopyMode = 'replace' | 'merge';

export interface PlanChanges {
  create: WithoutId<PlanEntry>[];
  deleteIds: string[];
}

const key = (e: Pick<PlanEntry, 'date' | 'slot' | 'dishId'>) => `${e.date}|${e.slot}|${e.dishId}`;

/**
 * Works out how to copy last week's entries into this week (shifted by 7
 * days, keeping servingsOverride).
 *
 * - replace: delete every entry already in this week, then add all copies.
 * - merge: keep this week's entries and add only the copies that are not
 *   exact duplicates (same date, slot and dish) of an existing entry.
 */
export function planCopyWeek(
  previousWeek: readonly PlanEntry[],
  currentWeek: readonly PlanEntry[],
  mode: CopyMode,
): PlanChanges {
  const copies = previousWeek.map((e): WithoutId<PlanEntry> => ({
    date: addDays(e.date, 7),
    slot: e.slot,
    dishId: e.dishId,
    servingsOverride: e.servingsOverride,
  }));

  if (mode === 'replace') return { create: copies, deleteIds: currentWeek.map((e) => e.id) };

  const existing = new Set(currentWeek.map(key));
  return { create: copies.filter((c) => !existing.has(key(c))), deleteIds: [] };
}
