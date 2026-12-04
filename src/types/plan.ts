import type { IsoDate } from './common';

/** users/{uid}/plan/{entryId}: a dish assigned to a day and slot. */
export interface PlanEntry {
  id: string;
  date: IsoDate;
  /** Slot name, one of Settings.slots (e.g. "Breakfast"). */
  slot: string;
  dishId: string;
  servingsOverride: number | null;
}
