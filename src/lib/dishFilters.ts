import type { Dish, Ingredient } from '../types';

export type IngredientMatch = 'all' | 'any';
export type DishSort = 'title' | 'newest' | 'lastCooked';

export interface DishFilters {
  /** Free text; every word must appear in the title, ingredient names, categories or notes. */
  search: string;
  /** Dish must have at least one of these categories (empty = no filter). */
  categories: string[];
  /** Ingredient ids; see `ingredientMatch` (empty = no filter). */
  ingredientIds: string[];
  /** 'all': dish must contain every selected ingredient. 'any': at least one. */
  ingredientMatch: IngredientMatch;
  /** Only dishes that have never been marked as cooked. */
  neverCooked: boolean;
  /** Owner uids; the dish must belong to one of them (empty = no filter). */
  owners: string[];
  sort: DishSort;
}

export const DEFAULT_DISH_FILTERS: DishFilters = {
  search: '',
  categories: [],
  ingredientIds: [],
  ingredientMatch: 'all',
  neverCooked: false,
  owners: [],
  sort: 'title',
};

const lower = (s: string) => s.toLocaleLowerCase();

function searchText(dish: Dish, ingredientNames: ReadonlyMap<string, string>): string {
  return lower(
    [
      dish.title,
      ...dish.lines.map((line) => ingredientNames.get(line.ingredientId) ?? ''),
      ...dish.categories,
      dish.notes,
    ].join('\n'),
  );
}

function createdMillis(dish: Dish): number {
  return dish.createdAt?.toMillis?.() ?? 0;
}

/** Never cooked sorts before everything (-1): those are the dishes you have not made in longest. */
function cookedMillis(dish: Dish): number {
  return dish.lastCookedAt?.toMillis?.() ?? -1;
}

const byTitle = (a: Dish, b: Dish) =>
  a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true });

/**
 * Filters and sorts dishes in memory. Filter types combine with AND:
 * search AND categories AND ingredients AND owners.
 */
export function filterDishes(
  dishes: readonly Dish[],
  ingredients: readonly Pick<Ingredient, 'id' | 'name'>[],
  filters: DishFilters,
): Dish[] {
  const names = new Map(ingredients.map((i) => [i.id, i.name]));
  const terms = lower(filters.search).split(/\s+/).filter(Boolean);
  const wantedCategories = new Set(filters.categories.map(lower));
  const wantedIngredients = filters.ingredientIds;
  const wantedOwners = new Set(filters.owners ?? []);

  const result = dishes.filter((dish) => {
    if (terms.length > 0) {
      const text = searchText(dish, names);
      if (!terms.every((term) => text.includes(term))) return false;
    }
    if (filters.neverCooked && dish.lastCookedAt) return false;
    if (wantedOwners.size > 0 && !wantedOwners.has(dish.ownerUid)) return false;
    if (wantedCategories.size > 0 && !dish.categories.some((c) => wantedCategories.has(lower(c))))
      return false;
    if (wantedIngredients.length > 0) {
      const has = new Set(dish.lines.map((line) => line.ingredientId));
      const matches =
        filters.ingredientMatch === 'all'
          ? wantedIngredients.every((id) => has.has(id))
          : wantedIngredients.some((id) => has.has(id));
      if (!matches) return false;
    }
    return true;
  });

  const comparators: Record<DishSort, (a: Dish, b: Dish) => number> = {
    title: byTitle,
    newest: (a, b) => createdMillis(b) - createdMillis(a) || byTitle(a, b),
    lastCooked: (a, b) => cookedMillis(a) - cookedMillis(b) || byTitle(a, b),
  };
  return result.sort(comparators[filters.sort]);
}

/**
 * Category names for suggestions and filter chips: the defaults plus every
 * category used on a dish, deduplicated case-insensitively (the first
 * spelling seen wins), sorted alphabetically.
 */
export function collectCategories(
  dishes: readonly Pick<Dish, 'categories'>[],
  defaults: readonly string[] = [],
): string[] {
  const seen = new Map<string, string>();
  for (const name of [...defaults, ...dishes.flatMap((d) => d.categories)]) {
    const trimmed = name.trim();
    if (trimmed && !seen.has(lower(trimmed))) seen.set(lower(trimmed), trimmed);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}
