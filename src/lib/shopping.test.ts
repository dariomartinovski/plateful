import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';

import type { Dish, DishLine, Ingredient, PlanEntry } from '../types';
import {
  arrangeShoppingList,
  buildShoppingList,
  formatItemTotal,
  formatSource,
  shoppingCheckId,
  type ShoppingItem,
} from './shopping';

// Timestamp is only used as a type in the data model; the logic never reads it.
const created = Timestamp.fromMillis(0);

const ing = (id: string, name: string, extra: Partial<Ingredient> = {}): Ingredient => ({
  id,
  name,
  nameLower: name.toLowerCase(),
  isStaple: false,
  inPantry: false,
  ...extra,
});

const line = (
  ingredientId: string,
  amount: number | null = null,
  unit: string | null = null,
): DishLine => ({
  ingredientId,
  amount,
  unit,
});

const dish = (id: string, title: string, servings: number, lines: DishLine[]): Dish => ({
  id,
  title,
  servings,
  lines,
  categories: [],
  notes: '',
  prepLeadDays: 0,
  createdAt: created,
  lastCookedAt: null,
  ownerUid: 'me',
  ownerName: 'Me',
});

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

const ingredients = [
  ing('banana', 'Banana'),
  ing('milk', 'Milk'),
  ing('yogurt', 'Greek yogurt'),
  ing('salt', 'Salt', { isStaple: true }),
  ing('oats', 'Oats', { inPantry: true }),
  ing('flour', 'flour'),
];

const pancakes = dish('pancakes', 'Pancakes', 2, [
  line('banana', 2),
  line('milk', 200, 'ml'),
  line('salt'),
  line('flour', 150, 'g'),
]);
const chia = dish('chia', 'Chia pudding', 1, [
  line('banana', 1),
  line('milk', 1, 'cup'),
  line('yogurt'),
]);
const porridge = dish('porridge', 'Porridge', 1, [line('oats', 50, 'g'), line('yogurt')]);
const dishes = [pancakes, chia, porridge];

const build = (planEntries: PlanEntry[], includeStaples = false) =>
  buildShoppingList({ planEntries, dishes, ingredients, options: { includeStaples } });
const item = (items: ShoppingItem[], id: string) => items.find((i) => i.ingredientId === id);

describe('buildShoppingList', () => {
  it('returns an empty list for an empty range', () => {
    expect(build([])).toEqual([]);
  });

  it('sums the same ingredient with the same unit across dishes', () => {
    const items = build([
      plan('2026-12-08', 'Breakfast', 'pancakes'),
      plan('2026-12-09', 'Breakfast', 'chia'),
    ]);
    expect(item(items, 'banana')?.totals).toEqual([{ amount: 3, unit: null }]);
  });

  it('keeps different units for the same ingredient as separate parts', () => {
    const items = build([
      plan('2026-12-08', 'Breakfast', 'pancakes'),
      plan('2026-12-09', 'Breakfast', 'chia'),
    ]);
    expect(item(items, 'milk')?.totals).toEqual([
      { amount: 200, unit: 'ml' },
      { amount: 1, unit: 'cup' },
    ]);
  });

  it('counts lines without an amount instead of treating them as zero', () => {
    const items = build([
      plan('2026-12-08', 'Breakfast', 'chia'),
      plan('2026-12-09', 'Breakfast', 'porridge'),
    ]);
    const yogurt = item(items, 'yogurt');
    expect(yogurt?.totals).toEqual([]);
    expect(yogurt?.unspecifiedCount).toBe(2);
    expect(yogurt?.sources.map((s) => s.amount)).toEqual([null, null]);
  });

  it('scales by the servings override', () => {
    // Pancakes are written for 2; planned for 4 -> double; planned for 1 -> half.
    const items = build([
      plan('2026-12-08', 'Breakfast', 'pancakes', 4),
      plan('2026-12-09', 'Breakfast', 'pancakes', 1),
    ]);
    expect(item(items, 'banana')?.totals).toEqual([{ amount: 5, unit: null }]);
    expect(item(items, 'banana')?.sources.map((s) => s.amount)).toEqual([4, 1]);
    expect(item(items, 'flour')?.totals).toEqual([{ amount: 375, unit: 'g' }]);
  });

  it('excludes staples unless includeStaples is true', () => {
    const entries = [plan('2026-12-08', 'Breakfast', 'pancakes')];
    expect(item(build(entries), 'salt')).toBeUndefined();
    const salt = item(build(entries, true), 'salt');
    expect(salt?.isStaple).toBe(true);
    expect(salt?.unspecifiedCount).toBe(1);
  });

  it('counts the same dish planned twice twice', () => {
    const items = build([
      plan('2026-12-08', 'Breakfast', 'chia'),
      plan('2026-12-08', 'Snack', 'chia'),
    ]);
    expect(item(items, 'banana')?.totals).toEqual([{ amount: 2, unit: null }]);
    expect(item(items, 'banana')?.sources).toHaveLength(2);
  });

  it('skips entries whose dish is missing and lines whose ingredient is missing', () => {
    const ghost = dish('ghost', 'Ghost', 1, [line('banana', 5), line('nope', 1, 'kg')]);
    const items = buildShoppingList({
      planEntries: [plan('2026-12-08', 'Lunch', 'deleted'), plan('2026-12-08', 'Lunch', 'ghost')],
      dishes: [ghost],
      ingredients,
      options: { includeStaples: false },
    });
    expect(items.map((i) => i.ingredientId)).toEqual(['banana']);
    expect(item(items, 'banana')?.totals).toEqual([{ amount: 5, unit: null }]);
  });

  it('carries the pantry flag and sorts alphabetically by name, ignoring case', () => {
    const items = build([
      plan('2026-12-08', 'Breakfast', 'pancakes'),
      plan('2026-12-08', 'Lunch', 'porridge'),
    ]);
    expect(items.map((i) => i.name)).toEqual(['Banana', 'flour', 'Greek yogurt', 'Milk', 'Oats']);
    expect(item(items, 'oats')?.inPantry).toBe(true);
  });

  it('lists sources with dish, day and slot, ordered by date then slot order', () => {
    const items = buildShoppingList({
      planEntries: [
        plan('2026-12-09', 'Breakfast', 'chia'),
        plan('2026-12-08', 'Snack', 'chia'),
        plan('2026-12-08', 'Breakfast', 'pancakes'),
      ],
      dishes,
      ingredients,
      options: { includeStaples: false, slotOrder: ['Breakfast', 'Lunch', 'Dinner', 'Snack'] },
    });
    expect(item(items, 'banana')?.sources).toEqual([
      expect.objectContaining({
        dishId: 'pancakes',
        dishTitle: 'Pancakes',
        ownerName: 'Me',
        date: '2026-12-08',
        slot: 'Breakfast',
        amount: 2,
        unit: null,
      }),
      expect.objectContaining({ dishId: 'chia', date: '2026-12-08', slot: 'Snack', amount: 1 }),
      expect.objectContaining({ dishId: 'chia', date: '2026-12-09', slot: 'Breakfast', amount: 1 }),
    ]);
  });
});

describe('formatItemTotal', () => {
  const base = { ingredientId: 'x', name: 'X', isStaple: false, inPantry: false };
  const src = {
    entryId: 'e',
    dishId: 'd',
    dishTitle: 'D',
    ownerName: 'Me',
    date: '2026-12-08',
    slot: 'Lunch',
    amount: null,
    unit: null,
  };

  it('shows unitless totals as a count', () => {
    expect(
      formatItemTotal({
        ...base,
        totals: [{ amount: 3, unit: null }],
        unspecifiedCount: 0,
        sources: [],
      }),
    ).toBe('×3');
  });

  it('joins mixed units with +', () => {
    expect(
      formatItemTotal({
        ...base,
        totals: [
          { amount: 200, unit: 'ml' },
          { amount: 1, unit: 'cup' },
        ],
        unspecifiedCount: 0,
        sources: [],
      }),
    ).toBe('200 ml + 1 cup');
  });

  it('adds "+ some" when some lines have no amount', () => {
    expect(
      formatItemTotal({
        ...base,
        totals: [{ amount: 150, unit: 'g' }],
        unspecifiedCount: 1,
        sources: [],
      }),
    ).toBe('150 g + some');
  });

  it('says how many dishes need it when no line has an amount', () => {
    expect(formatItemTotal({ ...base, totals: [], unspecifiedCount: 2, sources: [src, src] })).toBe(
      'needed in 2 dishes',
    );
    expect(formatItemTotal({ ...base, totals: [], unspecifiedCount: 1, sources: [src] })).toBe(
      'needed in 1 dish',
    );
  });
});

describe('formatSource', () => {
  it('describes one contribution', () => {
    // 2026-12-08 is a Tuesday.
    const s = {
      entryId: 'e',
      dishId: 'p',
      dishTitle: 'Pancakes',
      ownerName: 'Me',
      date: '2026-12-08',
      slot: 'Breakfast',
    };
    expect(formatSource({ ...s, amount: 2, unit: null })).toMatch(
      /^2 for Pancakes \(Breakfast, \S+\)$/,
    );
    expect(formatSource({ ...s, amount: 200, unit: 'ml' })).toMatch(/^200 ml for Pancakes/);
    expect(formatSource({ ...s, amount: null, unit: null })).toMatch(/^Some for Pancakes/);
  });
});

describe('arrangeShoppingList', () => {
  const mk = (id: string, inPantry = false): ShoppingItem => ({
    ingredientId: id,
    name: id,
    isStaple: false,
    inPantry,
    totals: [],
    unspecifiedCount: 1,
    sources: [],
  });

  it('splits pantry items into their own group and moves checked items to the bottom of each group', () => {
    const items = [mk('a'), mk('b', true), mk('c'), mk('d'), mk('e', true)];
    const { toBuy, inPantry } = arrangeShoppingList(items, new Set(['a', 'b']));
    expect(toBuy.map((i) => i.ingredientId)).toEqual(['c', 'd', 'a']);
    expect(inPantry.map((i) => i.ingredientId)).toEqual(['e', 'b']);
  });
});

describe('shoppingCheckId', () => {
  it('is deterministic for an ingredient and range', () => {
    expect(shoppingCheckId('banana', '2026-12-08', '2026-12-09')).toBe(
      'banana_2026-12-08_2026-12-09',
    );
    expect(shoppingCheckId('banana', '2026-12-08', '2026-12-09')).toBe(
      shoppingCheckId('banana', '2026-12-08', '2026-12-09'),
    );
  });
});

describe('owner in the breakdown', () => {
  it('names the dish owner when asked', () => {
    const s = {
      entryId: 'e',
      dishId: 'd',
      dishTitle: 'Pancakes',
      ownerName: 'Darko',
      date: '2026-12-08',
      slot: 'Breakfast',
      amount: 2,
      unit: null,
    };
    expect(formatSource(s, { showOwner: true })).toMatch(/^2 for Pancakes \(Darko\) · Breakfast, /);
    expect(formatSource(s)).toMatch(/^2 for Pancakes \(Breakfast, /);
  });

  it('carries the owner from the dish', () => {
    const items = buildShoppingList({
      planEntries: [plan('2026-12-08', 'Lunch', 'd1')],
      dishes: [{ ...dish('d1', 'Pancakes', 2, [line('egg', 2)]), ownerName: 'Darko' }],
      ingredients: [ing('egg', 'Egg')],
      options: { includeStaples: true },
    });
    expect(items[0]?.sources[0]?.ownerName).toBe('Darko');
  });
});
