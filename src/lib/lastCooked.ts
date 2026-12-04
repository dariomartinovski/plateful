/*
 * "Last cooked" dates, as calendar days. Pure functions: no React, no Firebase.
 */
import type { IsoDate } from '../types';
import { daysBetween } from './dates';

/** "Never cooked", "Last cooked today", "… yesterday", "… 5 days ago", "… 3 weeks ago", "… 3 months ago". */
export function formatLastCooked(lastCooked: IsoDate | null, today: IsoDate): string {
  if (!lastCooked) return 'Never cooked';
  const days = Math.max(0, daysBetween(lastCooked, today));
  const ago = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  let text: string;
  if (days === 0) text = 'today';
  else if (days === 1) text = 'yesterday';
  else if (days < 7) text = ago(days, 'day');
  else if (days < 30) text = ago(Math.floor(days / 7), 'week');
  else if (days < 365) text = ago(Math.floor(days / 30), 'month');
  else text = 'over a year ago';
  return `Last cooked ${text}`;
}

/**
 * The day to record when a plan entry is marked as cooked: its planned day,
 * but never in the future (then today). Returns null when it would not change
 * anything, because last cooked must never move backwards.
 */
export function cookedDayFor(
  entryDate: IsoDate,
  currentLastCooked: IsoDate | null,
  today: IsoDate,
): IsoDate | null {
  const day = entryDate > today ? today : entryDate;
  return currentLastCooked && currentLastCooked >= day ? null : day;
}
