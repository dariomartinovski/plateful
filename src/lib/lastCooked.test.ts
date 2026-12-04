import { describe, expect, it } from 'vitest';

import { cookedDayFor, formatLastCooked } from './lastCooked';

const today = '2026-12-04';

describe('formatLastCooked', () => {
  it('describes recent days', () => {
    expect(formatLastCooked(null, today)).toBe('Never cooked');
    expect(formatLastCooked('2026-12-04', today)).toBe('Last cooked today');
    expect(formatLastCooked('2026-12-03', today)).toBe('Last cooked yesterday');
    expect(formatLastCooked('2026-11-29', today)).toBe('Last cooked 5 days ago');
  });

  it('rounds longer gaps to weeks, months and years', () => {
    expect(formatLastCooked('2026-11-27', today)).toBe('Last cooked 1 week ago');
    expect(formatLastCooked('2026-11-10', today)).toBe('Last cooked 3 weeks ago');
    expect(formatLastCooked('2026-09-01', today)).toBe('Last cooked 3 months ago');
    expect(formatLastCooked('2025-06-01', today)).toBe('Last cooked over a year ago');
  });

  it('treats a future date as today', () => {
    expect(formatLastCooked('2026-12-10', today)).toBe('Last cooked today');
  });
});

describe('cookedDayFor', () => {
  it('uses the planned day', () => {
    expect(cookedDayFor('2026-12-02', null, today)).toBe('2026-12-02');
  });

  it('never records a future day: a future entry counts as cooked today', () => {
    expect(cookedDayFor('2026-12-06', null, today)).toBe('2026-12-04');
  });

  it('never moves last cooked backwards', () => {
    expect(cookedDayFor('2026-11-20', '2026-12-01', today)).toBeNull();
    expect(cookedDayFor('2026-12-01', '2026-12-01', today)).toBeNull();
    expect(cookedDayFor('2026-12-03', '2026-12-01', today)).toBe('2026-12-03');
  });
});
