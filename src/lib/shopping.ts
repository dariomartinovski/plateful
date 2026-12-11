/*
 * Turns plan entries into a shopping list. Pure functions: no React, no
 * Firebase. The caller passes only the entries for the dishes EATEN in the
 * selected range.
 */
import type { Dish, Ingredient, IsoDate, PlanEntry } from '../types';
import { formatWeekdayShort } from './dates';
import { formatAmount, scaleAmount, sumByUnit, type AmountGroup } from './units';

export interface ShoppingSource {
  entryId: string;
  dishId: string;
  dishTitle: string;
  /** The dish owner's name, for "2 for Pancakes (Darko)" in a shared household. */
  ownerName: string;
  date: IsoDate;
  slot: string;
  /** Scaled to the planned servings; null when the dish line has no amount. */
  amount: number | null;
  unit: string | null;
}

export interface ShoppingItem {
  ingredientId: string;
  name: string;
  isStaple: boolean;
  inPantry: boolean;
  /** Summed amounts, one group per unit. Empty when no line has an amount. */
  totals: AmountGroup[];
  /** Number of lines without an amount (never counted as zero). */
  unspecifiedCount: number;
  /** Every contribution, for the "where does this come from" breakdown. */
  sources: ShoppingSource[];
}

export interface ShoppingOptions {
  includeStaples: boolean;
  /** Slot names in display order, used to order the breakdown within a day. */
  slotOrder?: readonly string[];
}

export interface BuildShoppingListInput {
  planEntries: readonly PlanEntry[];
  dishes: readonly Dish[];
  ingredients: readonly Ingredient[];
  options: ShoppingOptions;
}

export function buildShoppingList({
  planEntries,
  dishes,
  ingredients,
  options,
}: BuildShoppingListInput): ShoppingItem[] {
  const dishById = new Map(dishes.map((d) => [d.id, d]));
  const ingredientById = new Map(ingredients.map((i) => [i.id, i]));
  const sourcesByIngredient = new Map<string, ShoppingSource[]>();

  for (const entry of planEntries) {
    const dish = dishById.get(entry.dishId);
    if (!dish) continue; // deleted dish
    const planned = entry.servingsOverride ?? dish.servings;
    for (const line of dish.lines) {
      const ingredient = ingredientById.get(line.ingredientId);
      if (!ingredient) continue; // deleted ingredient
      if (ingredient.isStaple && !options.includeStaples) continue;
      const list = sourcesByIngredient.get(ingredient.id) ?? [];
      list.push({
        entryId: entry.id,
        dishId: dish.id,
        dishTitle: dish.title,
        ownerName: dish.ownerName,
        date: entry.date,
        slot: entry.slot,
        amount: line.amount === null ? null : scaleAmount(line.amount, planned, dish.servings),
        unit: line.unit,
      });
      sourcesByIngredient.set(ingredient.id, list);
    }
  }

  const slotRank = (slot: string) => {
    const i = options.slotOrder?.indexOf(slot) ?? -1;
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const bySource = (a: ShoppingSource, b: ShoppingSource) =>
    a.date.localeCompare(b.date) ||
    slotRank(a.slot) - slotRank(b.slot) ||
    a.slot.localeCompare(b.slot) ||
    a.dishTitle.localeCompare(b.dishTitle);

  const items: ShoppingItem[] = [];
  for (const [ingredientId, sources] of sourcesByIngredient) {
    const ingredient = ingredientById.get(ingredientId)!;
    const withAmount = sources.filter(
      (s): s is ShoppingSource & { amount: number } => s.amount !== null,
    );
    items.push({
      ingredientId,
      name: ingredient.name,
      isStaple: ingredient.isStaple,
      inPantry: ingredient.inPantry,
      totals: sumByUnit(withAmount),
      unspecifiedCount: sources.length - withAmount.length,
      sources: sources.sort(bySource),
    });
  }

  return items.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/** "×3", "200 ml + 1 cup", "150 g + some" or "needed in 2 dishes". */
export function formatItemTotal(item: ShoppingItem): string {
  if (item.totals.length === 0) {
    const n = item.sources.length;
    return `needed in ${n} ${n === 1 ? 'dish' : 'dishes'}`;
  }
  const parts = item.totals.map((t) =>
    t.unit ? formatAmount(t.amount, t.unit) : `×${formatAmount(t.amount, null)}`,
  );
  if (item.unspecifiedCount > 0) parts.push('some');
  return parts.join(' + ');
}

/**
 * "2 for Pancakes (Breakfast, Tue)" or "Some for Pancakes (Breakfast, Tue)";
 * with the owner (shared households): "2 for Pancakes (Darko) · Breakfast, Tue".
 */
export function formatSource(
  source: ShoppingSource,
  options: { showOwner?: boolean } = {},
): string {
  const qty = source.amount === null ? 'Some' : formatAmount(source.amount, source.unit);
  const when = `${source.slot}, ${formatWeekdayShort(source.date)}`;
  return options.showOwner && source.ownerName
    ? `${qty} for ${source.dishTitle} (${source.ownerName}) · ${when}`
    : `${qty} for ${source.dishTitle} (${when})`;
}

/**
 * Splits the list into "to buy" and "you have this" (in pantry), keeping the
 * alphabetical order but moving checked items to the bottom of each group.
 */
export function arrangeShoppingList(
  items: readonly ShoppingItem[],
  checkedIds: ReadonlySet<string>,
) {
  const checkedLast = (list: ShoppingItem[]) => [
    ...list.filter((i) => !checkedIds.has(i.ingredientId)),
    ...list.filter((i) => checkedIds.has(i.ingredientId)),
  ];
  return {
    toBuy: checkedLast(items.filter((i) => !i.inPantry)),
    inPantry: checkedLast(items.filter((i) => i.inPantry)),
  };
}

/** Deterministic document id, so checking and unchecking update the same document. */
export function shoppingCheckId(
  ingredientId: string,
  rangeStart: IsoDate,
  rangeEnd: IsoDate,
): string {
  return `${ingredientId}_${rangeStart}_${rangeEnd}`;
}
