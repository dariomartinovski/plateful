/*
 * Shopping ranges: which days' meals the list covers. Pure functions.
 * A range is always about when dishes are EATEN.
 */
import type { Day } from 'date-fns';

import type { DefaultRange, IsoDate } from '../types';
import { addDays, formatDayShort, getWeekDays, isIsoDate } from './dates';

export type RangePreset = DefaultRange | 'custom';

export type RangeChoice =
  { preset: DefaultRange } | { preset: 'custom'; start: string; end: string };

export interface DateRange {
  start: IsoDate;
  end: IsoDate;
}

export const RANGE_LABELS: Record<RangePreset, string> = {
  tomorrow: 'Tomorrow',
  next2days: 'Next 2 days',
  thisWeek: 'This week',
  custom: 'Custom',
};

/**
 * - Tomorrow: tomorrow only.
 * - Next 2 days: tomorrow and the day after.
 * - This week: today to the last day of the current week.
 * - Custom: the given days (swapped if reversed); a missing day uses the other
 *   one, and with neither it falls back to tomorrow.
 */
export function resolveRange(choice: RangeChoice, today: IsoDate, weekStart: Day): DateRange {
  const tomorrow = addDays(today, 1);
  switch (choice.preset) {
    case 'tomorrow':
      return { start: tomorrow, end: tomorrow };
    case 'next2days':
      return { start: tomorrow, end: addDays(today, 2) };
    case 'thisWeek':
      return { start: today, end: getWeekDays(today, weekStart)[6]! };
    case 'custom': {
      const start = isIsoDate(choice.start) ? choice.start : null;
      const end = isIsoDate(choice.end) ? choice.end : null;
      const a = start ?? end ?? tomorrow;
      const b = end ?? start ?? tomorrow;
      return a <= b ? { start: a, end: b } : { start: b, end: a };
    }
  }
}

/** "Sat 5 Dec" or "Sat 5 Dec – Sun 6 Dec". */
export function formatRangeLabel({ start, end }: DateRange): string {
  return start === end
    ? formatDayShort(start)
    : `${formatDayShort(start)} – ${formatDayShort(end)}`;
}

/**
 * Days whose prep (dish starts) is shown alongside a shopping range: the range
 * itself, plus the day before it when the range lies in the future. So
 * "Tomorrow" also shows what to start today for tomorrow or the day after.
 */
export function prepWindow(range: DateRange, today: IsoDate): DateRange {
  return { start: range.start > today ? addDays(range.start, -1) : range.start, end: range.end };
}
