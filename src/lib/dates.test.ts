import { describe, expect, it } from 'vitest';

import {
  addDays,
  dayOfWeek,
  daysBetween,
  formatRange,
  fromIsoDate,
  getWeekDays,
  isIsoDate,
  nextWeek,
  previousWeek,
  startOfWeek,
  toIsoDate,
  today,
} from './dates';

// vite.config.ts runs tests in Europe/Skopje, which has daylight saving time.

describe('toIsoDate / fromIsoDate', () => {
  it('uses the local calendar day, even late in the evening', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toIsoDate(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05');
  });

  it('round-trips', () => {
    expect(toIsoDate(fromIsoDate('2026-12-31'))).toBe('2026-12-31');
    expect(fromIsoDate('2026-03-29').getHours()).toBe(0);
  });

  it('pads small years', () => {
    expect(toIsoDate(new Date(2026, 8, 9))).toBe('2026-09-09');
  });
});

describe('isIsoDate', () => {
  it('accepts real days only', () => {
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('2026-2-3')).toBe(false);
    expect(isIsoDate('nope')).toBe(false);
  });
});

describe('today', () => {
  it('returns the local day of the given moment', () => {
    expect(today(new Date(2026, 11, 4, 23, 30))).toBe('2026-12-04');
  });
});

describe('addDays', () => {
  it('crosses month and year ends', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('is not thrown off by daylight saving changes', () => {
    // DST starts 2026-03-29 and ends 2026-10-25 in Europe.
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDays('2026-03-23', 7)).toBe('2026-03-30');
  });

  it('moves whole weeks', () => {
    expect(nextWeek('2026-12-28')).toBe('2027-01-04');
    expect(previousWeek('2027-01-04')).toBe('2026-12-28');
  });
});

describe('daysBetween', () => {
  it('counts calendar days across DST', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-12-04', '2026-11-27')).toBe(-7);
  });
});

describe('week helpers', () => {
  it('knows the weekday', () => {
    expect(dayOfWeek('2026-12-04')).toBe(5); // Friday
  });

  it('finds the start of the week for a Monday start', () => {
    expect(startOfWeek('2026-12-04', 1)).toBe('2026-11-30');
    expect(startOfWeek('2026-11-30', 1)).toBe('2026-11-30');
    expect(startOfWeek('2026-12-06', 1)).toBe('2026-11-30'); // Sunday
  });

  it('finds the start of the week for a Sunday start', () => {
    expect(startOfWeek('2026-12-04', 0)).toBe('2026-11-29');
    expect(startOfWeek('2026-12-06', 0)).toBe('2026-12-06');
  });

  it('lists 7 days from the week start', () => {
    expect(getWeekDays('2026-12-04', 1)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(getWeekDays('2026-12-31', 6)).toEqual([
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
  });

  it('gives 7 distinct days for a week containing a DST change', () => {
    const days = getWeekDays('2026-03-29', 1);
    expect(new Set(days).size).toBe(7);
    expect(days[0]).toBe('2026-03-23');
    expect(days[6]).toBe('2026-03-29');
  });
});

describe('formatRange', () => {
  it('shortens ranges within a month, across months and across years', () => {
    expect(formatRange('2026-12-07', '2026-12-13')).toMatch(/^7 – 13 \S+ 2026$/);
    expect(formatRange('2026-11-30', '2026-12-06')).toMatch(/^30 \S+ – 6 \S+ 2026$/);
    expect(formatRange('2026-12-28', '2027-01-03')).toMatch(/^28 \S+ 2026 – 3 \S+ 2027$/);
  });
});
