import { describe, expect, it } from 'vitest';

import { dish, ingredient, line } from '../test/fixtures';
import { getMissingIngredients, pantryIngredientIds, rankDishes } from './cookable';

const ingredients = [
  ingredient('egg', 'Egg', { inPantry: true }),
  ingredient('milk', 'Milk'),
  ingredient('flour', 'Flour', { inPantry: true }),
  ingredient('salt', 'Salt', { isStaple: true }),
  ingredient('banana', 'Banana'),
];

const pancakes = dish('pancakes', 'Pancakes', [
  line('egg'),
  line('milk'),
  line('flour'),
  line('salt'),
]);
const omelette = dish('omelette', 'Omelette', [line('egg'), line('salt')]);
const smoothie = dish('smoothie', 'Smoothie', [line('banana'), line('milk'), line('banana')]);
const toast = dish('toast', 'Toast', []);

describe('getMissingIngredients', () => {
  it('returns nothing when everything is available', () => {
    expect(getMissingIngredients(omelette, new Set(['egg']), ingredients)).toEqual([]);
  });

  it('returns the unavailable non-staple ingredients, each once, in recipe order', () => {
    expect(getMissingIngredients(pancakes, new Set(['egg']), ingredients).map((i) => i.id)).toEqual(
      ['milk', 'flour'],
    );
    expect(getMissingIngredients(smoothie, new Set(), ingredients).map((i) => i.id)).toEqual([
      'banana',
      'milk',
    ]);
  });

  it('always treats staples as available', () => {
    expect(getMissingIngredients(omelette, new Set(['egg']), ingredients)).toEqual([]);
    expect(
      getMissingIngredients(dish('s', 'Salted water', [line('salt')]), new Set(), ingredients),
    ).toEqual([]);
  });

  it('ignores lines whose ingredient no longer exists', () => {
    expect(getMissingIngredients(dish('x', 'X', [line('gone')]), new Set(), ingredients)).toEqual(
      [],
    );
  });

  it('treats a dish without ingredients as cookable', () => {
    expect(getMissingIngredients(toast, new Set(), ingredients)).toEqual([]);
  });
});

describe('rankDishes', () => {
  it('puts fully cookable dishes first, then fewest missing, then title', () => {
    const ranked = rankDishes(
      [smoothie, pancakes, toast, omelette],
      new Set(['egg', 'flour']),
      ingredients,
    );
    expect(ranked.map((r) => [r.dish.title, r.canCookNow, r.missingCount])).toEqual([
      ['Omelette', true, 0],
      ['Toast', true, 0],
      ['Pancakes', false, 1],
      ['Smoothie', false, 2],
    ]);
    expect(ranked[2]?.missing.map((i) => i.name)).toEqual(['Milk']);
  });

  it('with no availability, only dishes without (non-staple) ingredients are cookable', () => {
    const ranked = rankDishes([omelette, toast], new Set(), ingredients);
    expect(ranked.map((r) => [r.dish.id, r.canCookNow])).toEqual([
      ['toast', true],
      ['omelette', false],
    ]);
  });
});

describe('pantryIngredientIds', () => {
  it('collects ingredients marked as in the pantry', () => {
    expect([...pantryIngredientIds(ingredients)].sort()).toEqual(['egg', 'flour']);
  });
});
