import type { Dish, Ingredient } from '../types';

/*
 * Copying a person's dishes into another household (bringing them on join,
 * taking a copy on leave). Pure: the caller writes the result.
 *
 * - Only dishes owned by the caller are copied, each keeping its id, so
 *   repeating a copy overwrites instead of duplicating.
 * - Ingredient ids are remapped by name (trimmed, case-insensitive) to the
 *   target household's ingredients; missing ones are created with new ids.
 */

export interface DishCopyPlan {
  ingredientsToCreate: Ingredient[];
  dishesToWrite: Dish[];
}

const nameKey = (name: string) => name.trim().toLowerCase();

export function planDishCopy(
  sourceDishes: readonly Dish[],
  sourceIngredients: readonly Ingredient[],
  targetIngredients: readonly Ingredient[],
  callerUid: string,
  newId: () => string,
): DishCopyPlan {
  const sourceById = new Map(sourceIngredients.map((i) => [i.id, i]));
  const targetByName = new Map<string, string>();
  for (const i of targetIngredients) {
    const key = nameKey(i.name);
    if (!targetByName.has(key)) targetByName.set(key, i.id);
  }
  const ingredientsToCreate: Ingredient[] = [];

  function targetIdFor(sourceId: string): string | null {
    const source = sourceById.get(sourceId);
    if (!source) return null;
    const key = nameKey(source.name);
    const existing = targetByName.get(key);
    if (existing) return existing;
    const created: Ingredient = {
      id: newId(),
      name: source.name.trim(),
      nameLower: key,
      isStaple: source.isStaple,
      inPantry: false,
    };
    ingredientsToCreate.push(created);
    targetByName.set(key, created.id);
    return created.id;
  }

  const dishesToWrite = sourceDishes
    .filter((d) => d.ownerUid === callerUid)
    .map((d) => ({
      ...d,
      lines: d.lines.flatMap((l) => {
        const ingredientId = targetIdFor(l.ingredientId);
        return ingredientId ? [{ ...l, ingredientId }] : [];
      }),
    }));

  return { ingredientsToCreate, dishesToWrite };
}
