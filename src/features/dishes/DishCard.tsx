import { Link } from 'react-router';

import { formatLastCooked } from '../../lib/lastCooked';
import type { Dish, IsoDate } from '../../types';
import { CategoryChips } from './CategoryChips';
import { DishPlaceholder } from './DishPlaceholder';
import { lastCookedDay } from './lastCookedDay';
import { OwnerLabel } from './OwnerLabel';

interface DishCardProps {
  dish: Dish;
  ingredientNames: ReadonlyMap<string, string>;
  todayIso: IsoDate;
}

export function DishCard({ dish, ingredientNames, todayIso }: DishCardProps) {
  const cooked = lastCookedDay(dish);
  const names = dish.lines.map((l) => ingredientNames.get(l.ingredientId)).filter(Boolean);
  return (
    <Link
      to={`/dishes/${dish.id}`}
      className="flex h-full flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm transition hover:shadow-md focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none"
    >
      <DishPlaceholder title={dish.title} className="h-24 text-4xl sm:h-32" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h2 className="text-lg leading-snug font-semibold">{dish.title}</h2>
        <CategoryChips categories={dish.categories} />
        <p className="text-sm text-stone-500">
          Serves {dish.servings} · {dish.lines.length}{' '}
          {dish.lines.length === 1 ? 'ingredient' : 'ingredients'}
        </p>
        {names.length > 0 && (
          <p className="line-clamp-2 text-sm text-stone-600">{names.join(', ')}</p>
        )}
        <div className="mt-auto flex items-end gap-2 pt-1 empty:hidden">
          {cooked && (
            <p className="min-w-0 flex-1 text-xs text-stone-500">
              {formatLastCooked(cooked, todayIso)}
            </p>
          )}
          <OwnerLabel dish={dish} className="ml-auto shrink-0" />
        </div>
      </div>
    </Link>
  );
}
