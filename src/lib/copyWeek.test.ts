import { describe, expect, it } from 'vitest';

import type { PlanEntry } from '../types';
import { planCopyWeek } from './copyWeek';

const entry = (
  id: string,
  date: string,
  slot: string,
  dishId: string,
  servingsOverride: number | null = null,
): PlanEntry => ({
  id,
  date,
  slot,
  dishId,
  servingsOverride,
});

// Previous week: 30 Nov – 6 Dec 2026. Current week: 7 – 13 Dec 2026.
const previous = [
  entry('p1', '2026-11-30', 'Breakfast', 'pancakes'),
  entry('p2', '2026-11-30', 'Dinner', 'curry', 4),
  entry('p3', '2026-12-06', 'Lunch', 'salad'), // Sunday -> next Sunday, across the month
];

describe('planCopyWeek', () => {
  it('shifts every entry by 7 days and keeps servingsOverride', () => {
    expect(planCopyWeek(previous, [], 'merge')).toEqual({
      create: [
        { date: '2026-12-07', slot: 'Breakfast', dishId: 'pancakes', servingsOverride: null },
        { date: '2026-12-07', slot: 'Dinner', dishId: 'curry', servingsOverride: 4 },
        { date: '2026-12-13', slot: 'Lunch', dishId: 'salad', servingsOverride: null },
      ],
      deleteIds: [],
    });
  });

  it('crosses month and year ends', () => {
    const changes = planCopyWeek([entry('a', '2026-12-28', 'Lunch', 'x')], [], 'merge');
    expect(changes.create[0]?.date).toBe('2027-01-04');
  });

  it('replace deletes all current entries and creates all copies', () => {
    const current = [
      entry('c1', '2026-12-07', 'Breakfast', 'pancakes'),
      entry('c2', '2026-12-09', 'Snack', 'fruit'),
    ];
    const changes = planCopyWeek(previous, current, 'replace');
    expect(changes.deleteIds).toEqual(['c1', 'c2']);
    expect(changes.create).toHaveLength(3);
  });

  it('merge keeps current entries and skips exact duplicates only', () => {
    const current = [
      entry('c1', '2026-12-07', 'Breakfast', 'pancakes'), // exact duplicate of p1 -> skipped
      entry('c2', '2026-12-07', 'Lunch', 'curry'), // same dish, other slot -> p2 still copied
      entry('c3', '2026-12-13', 'Lunch', 'soup'), // same slot, other dish -> p3 still copied
    ];
    const changes = planCopyWeek(previous, current, 'merge');
    expect(changes.deleteIds).toEqual([]);
    expect(changes.create.map((c) => `${c.date} ${c.slot} ${c.dishId}`)).toEqual([
      '2026-12-07 Dinner curry',
      '2026-12-13 Lunch salad',
    ]);
  });

  it('merge treats a different servingsOverride as still a duplicate', () => {
    const current = [entry('c1', '2026-12-07', 'Dinner', 'curry', 2)];
    expect(planCopyWeek(previous, current, 'merge').create.map((c) => c.dishId)).toEqual([
      'pancakes',
      'salad',
    ]);
  });

  it('returns nothing to do for an empty previous week (merge)', () => {
    expect(planCopyWeek([], [entry('c1', '2026-12-07', 'Lunch', 'x')], 'merge')).toEqual({
      create: [],
      deleteIds: [],
    });
  });
});
