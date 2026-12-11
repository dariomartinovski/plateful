import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';

import type { Dish, Ingredient } from '../types';
import {
  collectCategories,
  DEFAULT_DISH_FILTERS,
  filterDishes,
  type DishFilters,
} from './dishFilters';

const ingredients: Pick<Ingredient, 'id' | 'name'>[] = [
  { id: 'banana', name: 'Banana' },
  { id: 'oats', name: 'Oats' },
  { id: 'chicken', name: 'Chicken' },
  { id: 'chia', name: 'Chia seeds' },
];

let created = 0;
function dish(partial: Partial<Dish> & Pick<Dish, 'id' | 'title'>): Dish {
  created += 1;
  return {
    servings: 2,
    categories: [],
    notes: '',
    prepLeadDays: 0,
    lines: [],
    createdAt: Timestamp.fromMillis(created * 1000),
    lastCookedAt: null,
    ownerUid: 'me',
    ownerName: 'Me',
    ...partial,
  };
}

const line = (ingredientId: string) => ({ ingredientId, amount: null, unit: null });

const pancakes = dish({
  id: 'pancakes',
  title: 'Pancakes',
  categories: ['Breakfast'],
  lines: [line('banana'), line('oats')],
});
const chia = dish({
  id: 'chia',
  title: 'chia pudding',
  categories: ['Breakfast', 'Work'],
  lines: [line('chia'), line('banana')],
  notes: 'Soak overnight',
});
const curry = dish({
  id: 'curry',
  title: 'Chicken curry',
  categories: ['Dinner'],
  lines: [line('chicken')],
});
const all = [curry, pancakes, chia];

const run = (filters: Partial<DishFilters>) =>
  filterDishes(all, ingredients, { ...DEFAULT_DISH_FILTERS, ...filters }).map((d) => d.id);

describe('filterDishes', () => {
  it('returns everything sorted by title (case-insensitive) with no filters', () => {
    expect(run({})).toEqual(['chia', 'curry', 'pancakes']);
  });

  it('sorts newest first', () => {
    expect(run({ sort: 'newest' })).toEqual(['curry', 'chia', 'pancakes']);
  });

  it('searches title, ingredient names, categories and notes, case-insensitively', () => {
    expect(run({ search: 'PANCAKE' })).toEqual(['pancakes']);
    expect(run({ search: 'banana' })).toEqual(['chia', 'pancakes']);
    expect(run({ search: 'dinner' })).toEqual(['curry']);
    expect(run({ search: 'overnight' })).toEqual(['chia']);
  });

  it('requires every search word to match', () => {
    expect(run({ search: 'banana work' })).toEqual(['chia']);
    expect(run({ search: 'banana dinner' })).toEqual([]);
  });

  it('filters by category: dish needs at least one selected category', () => {
    expect(run({ categories: ['work'] })).toEqual(['chia']);
    expect(run({ categories: ['Work', 'Dinner'] })).toEqual(['chia', 'curry']);
  });

  it('filters by ingredients with All (default)', () => {
    expect(run({ ingredientIds: ['banana', 'oats'] })).toEqual(['pancakes']);
  });

  it('filters by ingredients with Any', () => {
    expect(run({ ingredientIds: ['oats', 'chicken'], ingredientMatch: 'any' })).toEqual([
      'curry',
      'pancakes',
    ]);
  });

  it('combines filter types with AND', () => {
    expect(run({ categories: ['Breakfast'], ingredientIds: ['chia'], search: 'pudding' })).toEqual([
      'chia',
    ]);
    expect(run({ categories: ['Dinner'], ingredientIds: ['banana'] })).toEqual([]);
  });

  it('does not mutate the input', () => {
    const input = [...all];
    filterDishes(input, ingredients, DEFAULT_DISH_FILTERS);
    expect(input.map((d) => d.id)).toEqual(['curry', 'pancakes', 'chia']);
  });
});

describe('collectCategories', () => {
  it('merges defaults and used categories, deduplicated case-insensitively and sorted', () => {
    expect(
      collectCategories(
        [{ categories: ['breakfast', 'Work '] }, { categories: ['Asian'] }],
        ['Breakfast', 'Dinner'],
      ),
    ).toEqual(['Asian', 'Breakfast', 'Dinner', 'Work']);
  });
});

describe('last cooked', () => {
  const cooked = (id: string, title: string, millis: number | null) =>
    dish({ id, title, lastCookedAt: millis === null ? null : Timestamp.fromMillis(millis) });
  const list = [
    cooked('a', 'Apple pie', 3000),
    cooked('b', 'Bread', null),
    cooked('c', 'Curry', 1000),
    cooked('d', 'Dal', null),
  ];
  const go = (filters: Partial<DishFilters>) =>
    filterDishes(list, ingredients, { ...DEFAULT_DISH_FILTERS, ...filters }).map((d) => d.id);

  it('sorts by last cooked, never-cooked first, then oldest first', () => {
    expect(go({ sort: 'lastCooked' })).toEqual(['b', 'd', 'c', 'a']);
  });

  it('can show only never-cooked dishes', () => {
    expect(go({ neverCooked: true })).toEqual(['b', 'd']);
  });
});

describe('owner filter', () => {
  const pool = [
    dish({ id: '1', title: 'Pancakes', ownerUid: 'darko', ownerName: 'Darko' }),
    dish({ id: '2', title: 'Pesto', ownerUid: 'me', ownerName: 'Me' }),
    dish({ id: '3', title: 'Soup', ownerUid: 'marko', ownerName: 'Marko' }),
  ];
  it('keeps only dishes owned by one of the selected people', () => {
    const result = filterDishes(pool, [], { ...DEFAULT_DISH_FILTERS, owners: ['darko', 'marko'] });
    expect(result.map((d) => d.title)).toEqual(['Pancakes', 'Soup']);
  });
  it('is off when nobody is selected', () => {
    expect(filterDishes(pool, [], { ...DEFAULT_DISH_FILTERS, owners: [] })).toHaveLength(3);
  });
});
