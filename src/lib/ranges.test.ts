import { describe, expect, it } from 'vitest';

import { formatRangeLabel, prepWindow, resolveRange } from './ranges';

// 2026-12-04 is a Friday.
const today = '2026-12-04';

describe('resolveRange', () => {
  it('Tomorrow is just tomorrow', () => {
    expect(resolveRange({ preset: 'tomorrow' }, today, 1)).toEqual({
      start: '2026-12-05',
      end: '2026-12-05',
    });
  });

  it('Next 2 days is tomorrow and the day after', () => {
    expect(resolveRange({ preset: 'next2days' }, today, 1)).toEqual({
      start: '2026-12-05',
      end: '2026-12-06',
    });
  });

  it('This week runs from today to the last day of the week', () => {
    expect(resolveRange({ preset: 'thisWeek' }, today, 1)).toEqual({
      start: '2026-12-04',
      end: '2026-12-06',
    });
    // Sunday-start week ends on Saturday.
    expect(resolveRange({ preset: 'thisWeek' }, today, 0)).toEqual({
      start: '2026-12-04',
      end: '2026-12-05',
    });
  });

  it('Custom uses the given days, swapping them if reversed', () => {
    expect(
      resolveRange({ preset: 'custom', start: '2026-12-10', end: '2026-12-12' }, today, 1),
    ).toEqual({
      start: '2026-12-10',
      end: '2026-12-12',
    });
    expect(
      resolveRange({ preset: 'custom', start: '2026-12-12', end: '2026-12-10' }, today, 1),
    ).toEqual({
      start: '2026-12-10',
      end: '2026-12-12',
    });
  });

  it('Custom falls back to tomorrow for missing or invalid days', () => {
    expect(resolveRange({ preset: 'custom', start: '', end: 'nope' }, today, 1)).toEqual({
      start: '2026-12-05',
      end: '2026-12-05',
    });
    expect(resolveRange({ preset: 'custom', start: '2026-12-10', end: '' }, today, 1)).toEqual({
      start: '2026-12-10',
      end: '2026-12-10',
    });
  });
});

describe('formatRangeLabel', () => {
  it('shows one day or a span', () => {
    expect(formatRangeLabel({ start: '2026-12-05', end: '2026-12-05' })).toMatch(/5/);
    expect(formatRangeLabel({ start: '2026-12-05', end: '2026-12-06' })).toMatch(/5.*–.*6/);
  });
});

describe('prepWindow', () => {
  it('adds the day before a future range, so Tomorrow includes what to start today', () => {
    expect(prepWindow({ start: '2026-12-05', end: '2026-12-05' }, today)).toEqual({
      start: '2026-12-04',
      end: '2026-12-05',
    });
  });

  it('starts with the range when it starts today or earlier', () => {
    expect(prepWindow({ start: '2026-12-04', end: '2026-12-06' }, today)).toEqual({
      start: '2026-12-04',
      end: '2026-12-06',
    });
    expect(prepWindow({ start: '2026-11-01', end: '2026-11-03' }, today)).toEqual({
      start: '2026-11-01',
      end: '2026-11-03',
    });
  });
});
