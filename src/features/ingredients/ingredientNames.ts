import type { Ingredient } from '../../types';

/** Trimmed, lower-cased name used to compare ingredient names. */
export const normalizeName = (name: string) => name.trim().toLowerCase();

/** The ingredient whose name matches, ignoring case and surrounding whitespace. */
export function findIngredientByName<T extends Pick<Ingredient, 'id' | 'nameLower'>>(
  ingredients: readonly T[],
  name: string,
): T | undefined {
  const wanted = normalizeName(name);
  return wanted ? ingredients.find((i) => i.nameLower === wanted) : undefined;
}
