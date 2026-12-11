/** households/{householdId}/ingredients/{ingredientId} */
export interface Ingredient {
  id: string;
  name: string;
  /** name trimmed and lower-cased, for case-insensitive duplicate checks and search. */
  nameLower: string;
  isStaple: boolean;
  inPantry: boolean;
}
