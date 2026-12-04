import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { secondaryButton } from '../../app/ui/buttons';
import { pantryIngredientIds, rankDishes } from '../../lib/cookable';
import type { Dish, Ingredient } from '../../types';
import { IngredientMultiSelect } from '../ingredients/IngredientMultiSelect';
import { EmptyState } from '../../app/ui/EmptyState';

type Source = 'pantry' | 'pick';

interface CookPanelProps {
  dishes: readonly Dish[];
  ingredients: readonly Ingredient[];
  onAddToPlan: (dish: Dish) => void;
}

/** "What can I cook?": dishes ranked by how complete they are with what you have. */
export function CookPanel({ dishes, ingredients, onAddToPlan }: CookPanelProps) {
  const [source, setSource] = useState<Source>('pantry');
  const [picked, setPicked] = useState<string[]>([]);
  const [maxMissing, setMaxMissing] = useState<number | null>(null);

  const ranked = useMemo(() => {
    const available = source === 'pantry' ? pantryIngredientIds(ingredients) : new Set(picked);
    return rankDishes(dishes, available, ingredients).filter(
      (r) => maxMissing === null || r.missingCount <= maxMissing,
    );
  }, [dishes, ingredients, source, picked, maxMissing]);

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Use" className="flex rounded-xl bg-stone-100 p-1">
        {(
          [
            ['pantry', 'My pantry'],
            ['pick', 'Pick ingredients'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={source === value}
            onClick={() => setSource(value)}
            className={`min-h-11 flex-1 rounded-lg text-sm font-medium focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
              source === value ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {source === 'pick' && (
        <IngredientMultiSelect
          aria-label="Ingredients I have"
          placeholder="Which ingredients do you have?"
          ingredients={ingredients}
          value={picked}
          onChange={setPicked}
        />
      )}

      <label className="flex items-center gap-2 text-sm text-stone-700">
        Show
        <select
          value={maxMissing ?? 'all'}
          onChange={(e) => setMaxMissing(e.target.value === 'all' ? null : Number(e.target.value))}
          className="min-h-11 rounded-lg border border-stone-300 bg-white px-2 focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
        >
          <option value="all">all dishes</option>
          <option value="0">only dishes I can cook now</option>
          <option value="1">missing at most 1</option>
          <option value="2">missing at most 2</option>
          <option value="3">missing at most 3</option>
        </select>
      </label>

      {dishes.length === 0 ? (
        <EmptyState title="No dishes yet" action={{ to: '/dishes/new', label: 'Add a dish' }}>
          Add a few dishes and see which ones you can cook with what you have.
        </EmptyState>
      ) : ranked.length === 0 ? (
        <p className="py-10 text-center text-stone-600">
          No dishes match. Try allowing more missing ingredients.
        </p>
      ) : (
        <ul className="space-y-2" aria-label="Dishes you can cook">
          {ranked.map(({ dish, canCookNow, missing, missingCount }) => (
            <li
              key={dish.id}
              className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-3"
            >
              <div className="min-w-0 flex-1">
                <Link
                  to={`/dishes/${dish.id}`}
                  className="font-medium text-stone-900 hover:underline"
                >
                  {dish.title}
                </Link>
                {canCookNow ? (
                  <p className="text-sm font-medium text-green-700">Can cook now</p>
                ) : (
                  <p className="text-sm text-amber-800">
                    Missing {missingCount}: {missing.map((i) => i.name).join(', ')}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onAddToPlan(dish)}
                className={`${secondaryButton} shrink-0 px-3 text-sm`}
              >
                Add to plan
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
