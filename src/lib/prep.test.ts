import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';

import type { Dish, DishLine, Ingredient, PlanEntry } from '../types';
import { buildPrepList, getPrepDate, maxPrepLeadDays } from './prep';

const ingredients: Ingredient[] = [
  { id: 'chicken', name: 'Chicken', nameLower: 'chicken', isStaple: false, inPantry: false },
  { id: 'yogurt', name: 'Yogurt', nameLower: 'yogurt', isStaple: false, inPantry: false },
  { id: 'salt', name: 'Salt', nameLower: 'salt', isStaple: true, inPantry: false },
  { id: 'oats', name: 'Oats', nameLower: 'oats', isStaple: false, inPantry: false },
];

const line = (
  ingredientId: string,
  amount: number | null = null,
  unit: string | null = null,
): DishLine => ({
  ingredientId,
  amount,
  unit,
});

const dish = (
  id: string,
  title: string,
  prepLeadDays: number,
  servings: number,
  lines: DishLine[],
): Dish => ({
  id,
  title,
  prepLeadDays,
  servings,
  lines,
  categories: [],
  notes: '',
  createdAt: Timestamp.fromMillis(0),
  lastCookedAt: null,
  ownerUid: 'me',
  ownerName: 'Me',
});

const marinated = dish('marinated', 'Marinated chicken', 1, 2, [
  line('chicken', 500, 'g'),
  line('yogurt', 150, 'g'),
  line('salt'),
  line('gone', 1),
]);
const oats = dish('oats', 'Overnight oats', 1, 1, [line('oats', 50, 'g')]);
const stew = dish('stew', 'Slow stew', 2, 2, [line('chicken', 300, 'g')]);
const salad = dish('salad', 'Salad', 0, 1, []);
const dishes = [marinated, oats, stew, salad];

let n = 0;
const plan = (
  date: string,
  slot: string,
  dishId: string,
  servingsOverride: number | null = null,
): PlanEntry => ({
  id: `e${++n}`,
  date,
  slot,
  dishId,
  servingsOverride,
});

describe('getPrepDate', () => {
  it('subtracts the lead days, across month ends', () => {
    expect(getPrepDate('2026-12-08', 1)).toBe('2026-12-07');
    expect(getPrepDate('2026-12-01', 2)).toBe('2026-11-29');
    expect(getPrepDate('2026-12-08', 0)).toBe('2026-12-08');
  });
});

describe('maxPrepLeadDays', () => {
  it('is the largest lead time of any dish, 0 for none', () => {
    expect(maxPrepLeadDays(dishes)).toBe(2);
    expect(maxPrepLeadDays([])).toBe(0);
  });
});

describe('buildPrepList', () => {
  it('lists dishes STARTED in the range, even when eaten after it', () => {
    // Range is just 2026-12-07 (e.g. "Tomorrow" seen from 2026-12-06).
    const entries = [
      plan('2026-12-08', 'Dinner', 'marinated'), // start 12-07: in
      plan('2026-12-09', 'Dinner', 'stew'), // start 12-07: in
      plan('2026-12-07', 'Breakfast', 'oats'), // start 12-06: out (before)
      plan('2026-12-09', 'Breakfast', 'oats'), // start 12-08: out (after)
      plan('2026-12-07', 'Lunch', 'salad'), // no lead time: never prep
    ];
    const list = buildPrepList(entries, dishes, ingredients, '2026-12-07', '2026-12-07');
    expect(list.map((p) => [p.dishTitle, p.prepDate, p.date, p.slot, p.prepLeadDays])).toEqual([
      ['Marinated chicken', '2026-12-07', '2026-12-08', 'Dinner', 1],
      ['Slow stew', '2026-12-07', '2026-12-09', 'Dinner', 2],
    ]);
  });

  it('includes dishes started on any day of a longer range, sorted by start day then eating day', () => {
    const entries = [
      plan('2026-12-10', 'Dinner', 'marinated'),
      plan('2026-12-08', 'Breakfast', 'oats'),
    ];
    const list = buildPrepList(entries, dishes, ingredients, '2026-12-07', '2026-12-09');
    expect(list.map((p) => [p.dishTitle, p.prepDate])).toEqual([
      ['Overnight oats', '2026-12-07'],
      ['Marinated chicken', '2026-12-09'],
    ]);
  });

  it('scales ingredient lines by planned servings and skips unknown ingredients', () => {
    const [item] = buildPrepList(
      [plan('2026-12-08', 'Dinner', 'marinated', 4)],
      dishes,
      ingredients,
      '2026-12-07',
      '2026-12-07',
    );
    expect(item?.servings).toBe(4);
    expect(item?.lines).toEqual([
      { ingredientId: 'chicken', name: 'Chicken', amount: 1000, unit: 'g', isStaple: false },
      { ingredientId: 'yogurt', name: 'Yogurt', amount: 300, unit: 'g', isStaple: false },
      { ingredientId: 'salt', name: 'Salt', amount: null, unit: null, isStaple: true },
    ]);
  });

  it('skips entries whose dish was deleted', () => {
    expect(
      buildPrepList(
        [plan('2026-12-08', 'Dinner', 'deleted')],
        dishes,
        ingredients,
        '2026-12-07',
        '2026-12-07',
      ),
    ).toEqual([]);
  });

  it('returns nothing for an empty plan', () => {
    expect(buildPrepList([], dishes, ingredients, '2026-12-07', '2026-12-07')).toEqual([]);
  });
});
