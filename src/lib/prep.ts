/*
 * Which dishes must be STARTED in a range. Pure functions: no React, no
 * Firebase. The caller must pass plan entries up to (range end + the longest
 * lead time) so dishes eaten after the range but started in it are included.
 */
import type { Dish, Ingredient, IsoDate, PlanEntry } from '../types';
import { addDays } from './dates';
import { scaleAmount } from './units';

export interface PrepLine {
  ingredientId: string;
  name: string;
  amount: number | null;
  unit: string | null;
  isStaple: boolean;
}

export interface PrepItem {
  entryId: string;
  dishId: string;
  dishTitle: string;
  /** Day to start preparing. */
  prepDate: IsoDate;
  /** Day the dish is eaten. */
  date: IsoDate;
  slot: string;
  prepLeadDays: number;
  /** Planned servings (override or the dish default). */
  servings: number;
  lines: PrepLine[];
}

/** The day preparation must start: the planned day minus the lead days. */
export function getPrepDate(entryDate: IsoDate, prepLeadDays: number): IsoDate {
  return addDays(entryDate, -prepLeadDays);
}

/** The longest lead time of any dish: how far past a range the plan must be read. */
export function maxPrepLeadDays(dishes: readonly Pick<Dish, 'prepLeadDays'>[]): number {
  return dishes.reduce((max, d) => Math.max(max, d.prepLeadDays > 0 ? d.prepLeadDays : 0), 0);
}

/**
 * Dishes with a lead time whose prep date falls within [prepFrom, prepTo]
 * (inclusive), with their ingredients scaled to the planned servings.
 * Dishes without a lead time are not "prep": they are made on the day.
 */
export function buildPrepList(
  planEntries: readonly PlanEntry[],
  dishes: readonly Dish[],
  ingredients: readonly Ingredient[],
  prepFrom: IsoDate,
  prepTo: IsoDate,
): PrepItem[] {
  const dishById = new Map(dishes.map((d) => [d.id, d]));
  const ingredientById = new Map(ingredients.map((i) => [i.id, i]));
  const items: PrepItem[] = [];

  for (const entry of planEntries) {
    const dish = dishById.get(entry.dishId);
    if (!dish || !(dish.prepLeadDays > 0)) continue;
    const prepDate = getPrepDate(entry.date, dish.prepLeadDays);
    if (prepDate < prepFrom || prepDate > prepTo) continue;

    const servings = entry.servingsOverride ?? dish.servings;
    const lines: PrepLine[] = [];
    for (const line of dish.lines) {
      const ingredient = ingredientById.get(line.ingredientId);
      if (!ingredient) continue;
      lines.push({
        ingredientId: ingredient.id,
        name: ingredient.name,
        amount: line.amount === null ? null : scaleAmount(line.amount, servings, dish.servings),
        unit: line.unit,
        isStaple: ingredient.isStaple,
      });
    }

    items.push({
      entryId: entry.id,
      dishId: dish.id,
      dishTitle: dish.title,
      prepDate,
      date: entry.date,
      slot: entry.slot,
      prepLeadDays: dish.prepLeadDays,
      servings,
      lines,
    });
  }

  return items.sort(
    (a, b) =>
      a.prepDate.localeCompare(b.prepDate) ||
      a.date.localeCompare(b.date) ||
      a.dishTitle.localeCompare(b.dishTitle),
  );
}
