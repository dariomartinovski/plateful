/*
 * "What can I cook?": which dishes can be made with what is available.
 * Pure functions: no React, no Firebase. Staples always count as available.
 */
import type { Dish, Ingredient } from '../types';

export interface RankedDish {
  dish: Dish;
  canCookNow: boolean;
  /** Missing non-staple ingredients, each once, in recipe order. */
  missing: Ingredient[];
  missingCount: number;
}

/** Ingredient ids marked "I have it" in the pantry. */
export function pantryIngredientIds(ingredients: readonly Ingredient[]): Set<string> {
  return new Set(ingredients.filter((i) => i.inPantry).map((i) => i.id));
}

/**
 * The dish's non-staple ingredients that are not available. Lines pointing
 * at an ingredient that no longer exists are ignored.
 */
export function getMissingIngredients(
  dish: Pick<Dish, 'lines'>,
  availableIngredientIds: ReadonlySet<string>,
  ingredients: readonly Ingredient[],
): Ingredient[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const missing = new Map<string, Ingredient>();
  for (const { ingredientId } of dish.lines) {
    const ingredient = byId.get(ingredientId);
    if (!ingredient || ingredient.isStaple || availableIngredientIds.has(ingredientId)) continue;
    missing.set(ingredientId, ingredient);
  }
  return [...missing.values()];
}

/** Every dish with what it is missing: cookable first, then fewest missing, then title. */
export function rankDishes(
  dishes: readonly Dish[],
  availableIngredientIds: ReadonlySet<string>,
  ingredients: readonly Ingredient[],
): RankedDish[] {
  return dishes
    .map((dish) => {
      const missing = getMissingIngredients(dish, availableIngredientIds, ingredients);
      return { dish, missing, missingCount: missing.length, canCookNow: missing.length === 0 };
    })
    .sort(
      (a, b) =>
        a.missingCount - b.missingCount ||
        a.dish.title.localeCompare(b.dish.title, undefined, { sensitivity: 'base' }),
    );
}
