/*
 * Ingredient management: usage counts, likely duplicates and merging.
 * Pure functions: no React, no Firebase.
 */
import type { Dish, DishLine, Ingredient } from '../types';

export interface DishLinesUpdate {
  dishId: string;
  title: string;
  /** The dish's full new line list. */
  lines: DishLine[];
  /** True when the dish now lists the target ingredient more than once. */
  hasDuplicate: boolean;
}

export interface MergePlan {
  /** Only dishes that use the source ingredient. */
  updates: DishLinesUpdate[];
}

/**
 * Repoints every line that uses `sourceId` to `targetId`. Amounts, units and
 * order are kept. If a dish then lists the target twice, both lines are kept
 * (never combined automatically) and the dish is flagged.
 */
export function planMerge(sourceId: string, targetId: string, dishes: readonly Dish[]): MergePlan {
  if (sourceId === targetId) return { updates: [] };
  const updates: DishLinesUpdate[] = [];
  for (const dish of dishes) {
    if (!dish.lines.some((l) => l.ingredientId === sourceId)) continue;
    const lines = dish.lines.map((l) =>
      l.ingredientId === sourceId ? { ...l, ingredientId: targetId } : l,
    );
    const hasDuplicate = lines.filter((l) => l.ingredientId === targetId).length > 1;
    updates.push({ dishId: dish.id, title: dish.title, lines, hasDuplicate });
  }
  return { updates };
}

/** How many dishes use each ingredient (a dish counts once even with two lines). */
export function countUsage(dishes: readonly Pick<Dish, 'lines'>[]): Map<string, number> {
  const usage = new Map<string, number>();
  for (const dish of dishes) {
    for (const id of new Set(dish.lines.map((l) => l.ingredientId)))
      usage.set(id, (usage.get(id) ?? 0) + 1);
  }
  return usage;
}

/** Key for spotting likely duplicates: lower-case, single spaces, no trailing "s". */
export function duplicateKey(name: string): string {
  const key = name.trim().toLowerCase().replace(/\s+/g, ' ');
  return key.length > 1 && key.endsWith('s') ? key.slice(0, -1) : key;
}

/** Groups of two or more ingredients that are probably the same, most used first in each group. */
export function findDuplicateGroups(
  ingredients: readonly Ingredient[],
  usage: ReadonlyMap<string, number>,
): Ingredient[][] {
  const groups = new Map<string, Ingredient[]>();
  for (const ingredient of ingredients) {
    const key = duplicateKey(ingredient.name);
    groups.set(key, [...(groups.get(key) ?? []), ingredient]);
  }
  return [...groups.values()]
    .filter((g) => g.length > 1)
    .map((g) => [...g].sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0)));
}
