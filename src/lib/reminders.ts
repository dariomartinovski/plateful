/*
 * The in-app reminder: what to start preparing today, and how many things to
 * buy for tomorrow. Pure functions: no React, no Firebase.
 */
import type { Dish, Ingredient, IsoDate, PlanEntry } from '../types';
import { addDays } from './dates';
import { buildPrepList } from './prep';
import { buildShoppingList } from './shopping';

export interface Reminder {
  /** Titles of dishes that must be started today, alphabetical, each once. */
  prepToday: string[];
  /** Non-staple, non-pantry ingredients needed tomorrow that are not checked off yet. */
  buyTomorrowCount: number;
}

export interface ReminderInput {
  /** Entries from today to tomorrow + the longest lead time. */
  planEntries: readonly PlanEntry[];
  dishes: readonly Dish[];
  ingredients: readonly Ingredient[];
  today: IsoDate;
  /** Ingredient ids checked off on the "Tomorrow" shopping list. */
  checkedTomorrow: ReadonlySet<string>;
}

export function buildReminder({
  planEntries,
  dishes,
  ingredients,
  today,
  checkedTomorrow,
}: ReminderInput): Reminder {
  const prep = buildPrepList(planEntries, dishes, ingredients, today, today);
  const prepToday = [...new Set(prep.map((p) => p.dishTitle))].sort((a, b) => a.localeCompare(b));

  const tomorrow = addDays(today, 1);
  const items = buildShoppingList({
    planEntries: planEntries.filter((e) => e.date === tomorrow),
    dishes,
    ingredients,
    options: { includeStaples: false },
  });
  const buyTomorrowCount = items.filter(
    (i) => !i.inPantry && !checkedTomorrow.has(i.ingredientId),
  ).length;

  return { prepToday, buyTomorrowCount };
}
