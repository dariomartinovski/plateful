import { useState } from 'react';
import { Link } from 'react-router';

import { Sheet } from '../../app/ui/Sheet';
import { collectCategories, DEFAULT_DISH_FILTERS, filterDishes } from '../../lib/dishFilters';
import type { Dish, Ingredient } from '../../types';
import { CategoryChips } from '../dishes/CategoryChips';
import { CategoryFilter } from '../dishes/CategoryFilter';
import { DishPlaceholder } from '../dishes/DishPlaceholder';
import { OwnerFilter } from '../dishes/OwnerFilter';
import { OwnerLabel } from '../dishes/OwnerLabel';
import { collectOwners } from '../../lib/ownership';
import { useHousehold, useIsShared } from '../household/householdContext';

interface DishPickerProps {
  title: string;
  subtitle?: string;
  dishes: readonly Dish[];
  ingredients: readonly Pick<Ingredient, 'id' | 'name'>[];
  onPick: (dish: Dish) => void;
  onClose: () => void;
}

/**
 * Bottom sheet (phones) / modal (desktop) to choose a dish, with search and a
 * category filter. Mount it only while open so the search starts empty.
 */
export function DishPicker({
  title,
  subtitle,
  dishes,
  ingredients,
  onPick,
  onClose,
}: DishPickerProps) {
  const [search, setSearch] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [owners, setOwners] = useState<string[]>([]);
  const shared = useIsShared();
  const { members, member } = useHousehold();
  const uid = member?.uid ?? null;

  const allCategories = collectCategories(dishes);
  const visible = filterDishes(dishes, ingredients, {
    ...DEFAULT_DISH_FILTERS,
    search,
    categories,
    owners,
  });

  return (
    <Sheet open title={title} subtitle={subtitle} onClose={onClose}>
      {dishes.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <p className="text-stone-600">You have no dishes yet.</p>
          <Link
            to="/dishes/new"
            className="mt-3 inline-block font-medium text-green-700 underline underline-offset-2"
          >
            Add your first dish
          </Link>
        </div>
      ) : (
        <>
          <div className="sticky top-0 z-[1] space-y-3 border-b border-stone-100 bg-white px-4 pt-3 pb-2">
            <input
              type="search"
              aria-label="Search dishes"
              placeholder="Search dishes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
            />
            <CategoryFilter
              categories={allCategories}
              selected={categories}
              onChange={setCategories}
            />
            {shared && (
              <OwnerFilter
                owners={collectOwners(dishes, members)}
                selected={owners}
                onChange={setOwners}
                myUid={uid}
              />
            )}
          </div>
          {visible.length === 0 ? (
            <p className="px-4 py-10 text-center text-stone-600">No dishes match.</p>
          ) : (
            <ul className="divide-y divide-stone-100 px-2 py-1" aria-label="Dishes">
              {visible.map((dish) => (
                <li key={dish.id}>
                  <button
                    type="button"
                    onClick={() => onPick(dish)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none"
                  >
                    <DishPlaceholder
                      title={dish.title}
                      className="size-10 shrink-0 rounded-lg text-lg"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{dish.title}</span>
                      {dish.categories.length > 0 && (
                        <span className="mt-1 block">
                          <CategoryChips categories={dish.categories} inline />
                        </span>
                      )}
                    </span>
                    <OwnerLabel dish={dish} className="shrink-0 self-end" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Sheet>
  );
}
