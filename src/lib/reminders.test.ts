import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';

import type { Dish, Ingredient, PlanEntry } from '../types';
import { buildReminder } from './reminders';

const ingredients: Ingredient[] = [
  { id: 'chicken', name: 'Chicken', nameLower: 'chicken', isStaple: false, inPantry: false },
  { id: 'rice', name: 'Rice', nameLower: 'rice', isStaple: false, inPantry: true },
  { id: 'salt', name: 'Salt', nameLower: 'salt', isStaple: true, inPantry: false },
  { id: 'lemon', name: 'Lemon', nameLower: 'lemon', isStaple: false, inPantry: false },
];
const dish = (id: string, title: string, prepLeadDays: number, ingredientIds: string[]): Dish => ({
  id,
  title,
  prepLeadDays,
  servings: 2,
  lines: ingredientIds.map((ingredientId) => ({ ingredientId, amount: null, unit: null })),
  categories: [],
  notes: '',
  createdAt: Timestamp.fromMillis(0),
  lastCookedAt: null,
  ownerUid: 'me',
  ownerName: 'Me',
});
const dishes = [
  dish('marinated', 'Marinated chicken', 2, ['chicken', 'salt', 'lemon']),
  dish('pilaf', 'Pilaf', 0, ['rice', 'chicken']),
  dish('oats', 'Overnight oats', 1, []),
];
const plan = (id: string, date: string, dishId: string): PlanEntry => ({
  id,
  date,
  slot: 'Dinner',
  dishId,
  servingsOverride: null,
});

const today = '2026-12-04';

describe('buildReminder', () => {
  it('lists dishes to start today and counts non-staple, non-pantry items for tomorrow', () => {
    const r = buildReminder({
      planEntries: [
        plan('1', '2026-12-06', 'marinated'), // start today
        plan('2', '2026-12-05', 'oats'), // start today
        plan('3', '2026-12-05', 'pilaf'), // eaten tomorrow: chicken (rice is in pantry)
        plan('4', '2026-12-05', 'marinated'), // eaten tomorrow: chicken, lemon (salt is a staple); started yesterday
      ],
      dishes,
      ingredients,
      today,
      checkedTomorrow: new Set(),
    });
    expect(r.prepToday).toEqual(['Marinated chicken', 'Overnight oats']);
    expect(r.buyTomorrowCount).toBe(2); // chicken, lemon
  });

  it('does not count items already checked off for tomorrow', () => {
    const r = buildReminder({
      planEntries: [plan('1', '2026-12-05', 'marinated')],
      dishes,
      ingredients,
      today,
      checkedTomorrow: new Set(['chicken']),
    });
    expect(r.buyTomorrowCount).toBe(1);
  });

  it('lists a dish once even if it is started today for two meals', () => {
    const r = buildReminder({
      planEntries: [plan('1', '2026-12-06', 'marinated'), plan('2', '2026-12-06', 'marinated')],
      dishes,
      ingredients,
      today,
      checkedTomorrow: new Set(),
    });
    expect(r.prepToday).toEqual(['Marinated chicken']);
  });

  it('is empty when nothing is planned', () => {
    expect(
      buildReminder({ planEntries: [], dishes, ingredients, today, checkedTomorrow: new Set() }),
    ).toEqual({
      prepToday: [],
      buyTomorrowCount: 0,
    });
  });
});
