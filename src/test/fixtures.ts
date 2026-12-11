import { Timestamp } from 'firebase/firestore';

import type { Dish, DishLine, Ingredient, PlanEntry } from '../types';

/** Small builders for test data. */
export const ingredient = (
  id: string,
  name: string,
  extra: Partial<Ingredient> = {},
): Ingredient => ({
  id,
  name,
  nameLower: name.trim().toLowerCase(),
  isStaple: false,
  inPantry: false,
  ...extra,
});

export const line = (
  ingredientId: string,
  amount: number | null = null,
  unit: string | null = null,
): DishLine => ({
  ingredientId,
  amount,
  unit,
});

export const dish = (
  id: string,
  title: string,
  lines: DishLine[] = [],
  extra: Partial<Dish> = {},
): Dish => ({
  id,
  title,
  lines,
  servings: 2,
  categories: [],
  notes: '',
  prepLeadDays: 0,
  createdAt: Timestamp.fromMillis(0),
  lastCookedAt: null,
  ownerUid: 'me',
  ownerName: 'Me',
  ...extra,
});

export const entry = (id: string, date: string, slot: string, dishId: string): PlanEntry => ({
  id,
  date,
  slot,
  dishId,
  servingsOverride: null,
});
