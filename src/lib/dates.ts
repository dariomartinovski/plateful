import type { Day } from 'date-fns';

import type { IsoDate } from '../types';

/*
 * Calendar days are "YYYY-MM-DD" strings. To avoid time zone bugs, every
 * conversion goes through the LOCAL year/month/day (new Date(y, m, d) and
 * getFullYear/getMonth/getDate). Never use toISOString(): it converts to UTC
 * and can shift the day.
 */

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** Formats a Date as its local calendar day, e.g. "2026-12-04". */
export function toIsoDate(date: Date): IsoDate {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local midnight of the given day. */
export function fromIsoDate(value: IsoDate): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

export function isIsoDate(value: string): value is IsoDate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toIsoDate(fromIsoDate(value)) === value;
}

/** Today's local calendar day. */
export function today(now: Date = new Date()): IsoDate {
  return toIsoDate(now);
}

/** Adds (or with a negative n, subtracts) calendar days. Safe across DST and month ends. */
export function addDays(value: IsoDate, n: number): IsoDate {
  const [y, m, d] = value.split('-').map(Number);
  return toIsoDate(new Date(y!, m! - 1, d! + n));
}

/** 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(value: IsoDate): Day {
  return fromIsoDate(value).getDay() as Day;
}

/** First day of the week containing `value`. */
export function startOfWeek(value: IsoDate, weekStart: Day): IsoDate {
  return addDays(value, -((dayOfWeek(value) - weekStart + 7) % 7));
}

/** The 7 days of the week containing `value`, starting on `weekStart`. */
export function getWeekDays(value: IsoDate, weekStart: Day): IsoDate[] {
  const start = startOfWeek(value, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export const previousWeek = (value: IsoDate) => addDays(value, -7);
export const nextWeek = (value: IsoDate) => addDays(value, 7);

/** Number of days from `a` to `b` (positive when b is later). */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by!, bm! - 1, bd!) - Date.UTC(ay!, am! - 1, ad!)) / 86_400_000);
}

// ---------- formatting (uses the browser locale for month and weekday names) ----------

const fmt = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat(undefined, options);
  return (value: IsoDate) => f.format(fromIsoDate(value));
};

/** "Mon" */
export const formatWeekdayShort = fmt({ weekday: 'short' });
/** "Monday" */
export const formatWeekdayLong = fmt({ weekday: 'long' });
/** "4" */
export const formatDayOfMonth = (value: IsoDate) => String(fromIsoDate(value).getDate());
/** "Mon 4 Dec" (word order follows the locale) */
export const formatDayShort = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
/** "Monday 4 December" */
export const formatDayLong = fmt({ weekday: 'long', day: 'numeric', month: 'long' });

const monthShort = fmt({ month: 'short' });

/**
 * "1 – 7 Dec 2026", "29 Dec – 4 Jan 2027" or "30 Nov – 6 Dec 2026".
 * Day-month order is fixed; month names follow the locale.
 */
export function formatRange(start: IsoDate, end: IsoDate): string {
  const s = fromIsoDate(start);
  const e = fromIsoDate(end);
  const endText = `${e.getDate()} ${monthShort(end)} ${e.getFullYear()}`;
  if (s.getFullYear() !== e.getFullYear())
    return `${s.getDate()} ${monthShort(start)} ${s.getFullYear()} – ${endText}`;
  if (s.getMonth() !== e.getMonth()) return `${s.getDate()} ${monthShort(start)} – ${endText}`;
  return `${s.getDate()} – ${endText}`;
}
