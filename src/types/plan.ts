import type { IsoDate } from './common';

/** households/{householdId}/plan/{entryId}: a dish assigned to a day and slot. */
export interface PlanEntry {
  id: string;
  date: IsoDate;
  /** Slot name, one of Settings.slots (e.g. "Breakfast"). */
  slot: string;
  dishId: string;
  servingsOverride: number | null;
  /** Who planned it (set on new entries; older entries don't have it). */
  addedByUid?: string;
}
