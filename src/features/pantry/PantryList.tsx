import { useMemo, useState } from 'react';

import type { Ingredient } from '../../types';
import { EmptyState } from '../../app/ui/EmptyState';

const has = (i: Ingredient) => i.isStaple || i.inPantry;

export type PantryFilter = 'all' | 'in' | 'out';

interface PantryListProps {
  ingredients: readonly Ingredient[];
  onToggle: (ingredientId: string, inPantry: boolean) => void;
}

const FILTERS: { value: PantryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'in', label: 'In pantry' },
  { value: 'out', label: 'Not in pantry' },
];

/** Searchable ingredient list with an "I have it" switch per ingredient. Staples are always available. */
export function PantryList({ ingredients, onToggle }: PantryListProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PantryFilter>('all');

  const term = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      ingredients
        .filter((i) => !term || i.nameLower.includes(term))
        .filter((i) => (filter === 'all' ? true : filter === 'in' ? has(i) : !has(i)))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    [ingredients, term, filter],
  );

  return (
    <div className="space-y-3">
      <input
        type="search"
        aria-label="Search ingredients"
        placeholder="Search ingredients…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
      />
      <div
        role="group"
        aria-label="Show"
        className="inline-flex rounded-lg border border-stone-300 bg-white p-0.5"
      >
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`min-h-11 min-w-11 rounded-md px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
              filter === f.value
                ? 'text-on-accent bg-green-700'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {ingredients.length === 0 ? (
        <EmptyState
          title="Your pantry is empty"
          action={{ to: '/dishes/new', label: 'Add a dish' }}
        >
          Ingredients appear here once your dishes use them.
        </EmptyState>
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-stone-600">No ingredients match.</p>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
          {visible.map((i) => (
            <li key={i.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{i.name}</span>
                {i.isStaple && (
                  <span className="block text-xs text-stone-500">Staple · always available</span>
                )}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={has(i)}
                aria-label={`I have ${i.name}`}
                title={
                  i.isStaple
                    ? 'Staples are always available'
                    : has(i)
                      ? 'In your pantry'
                      : 'Not in your pantry'
                }
                disabled={i.isStaple}
                onClick={() => onToggle(i.id, !i.inPantry)}
                className="inline-flex min-h-11 items-center rounded-lg px-1 focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-10 rounded-full transition ${has(i) ? 'bg-green-700' : 'bg-stone-300'}`}
                >
                  <span
                    className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${has(i) ? 'left-[1.125rem]' : 'left-0.5'}`}
                  />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
