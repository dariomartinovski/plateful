import { useDeferredValue, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import Select from 'react-select';

import { PageHeader } from '../../app/PageHeader';
import { LoadError } from '../../app/ui/LoadError';
import { CardGridSkeleton } from '../../app/ui/Skeleton';
import { InstallHint } from '../../app/pwa/InstallHint';
import { primaryButton, secondaryButton } from '../../app/ui/buttons';
import { selectComponents, selectStyles, selectTheme } from '../../app/ui/selectStyles';
import {
  collectCategories,
  filterDishes,
  type DishFilters,
  type DishSort,
} from '../../lib/dishFilters';
import { useIngredients } from '../ingredients/useIngredients';
import { useToday } from '../planner/useToday';
import { ReminderBanner } from '../shopping/ReminderBanner';
import { collectOwners } from '../../lib/ownership';
import { useHousehold, useIsShared } from '../household/householdContext';
import { CategoryFilter } from './CategoryFilter';
import { OwnerFilter } from './OwnerFilter';
import { DishCard } from './DishCard';
import { useDishes } from './useDishes';

interface Option {
  value: string;
  label: string;
}

function parseFilters(params: URLSearchParams): DishFilters {
  return {
    search: params.get('q') ?? '',
    categories: params.getAll('cat'),
    ingredientIds: params.getAll('ing'),
    ingredientMatch: params.get('match') === 'any' ? 'any' : 'all',
    neverCooked: params.get('never') === '1',
    owners: params.getAll('owner'),
    sort: (['newest', 'lastCooked'] as const).find((v) => v === params.get('sort')) ?? 'title',
  };
}

/** Filters live in the URL, so they survive going to a dish and back. */
function useDishFilters() {
  const [params, setParams] = useSearchParams();
  // Stable until the URL changes, so the filtered list below is only recomputed then.
  const filters = useMemo(() => parseFilters(params), [params]);

  function update(patch: Partial<DishFilters>) {
    const next = { ...filters, ...patch };
    const p = new URLSearchParams();
    if (next.search) p.set('q', next.search);
    next.categories.forEach((c) => p.append('cat', c));
    next.ingredientIds.forEach((i) => p.append('ing', i));
    if (next.ingredientMatch === 'any') p.set('match', 'any');
    if (next.neverCooked) p.set('never', '1');
    next.owners.forEach((o) => p.append('owner', o));
    if (next.sort !== 'title') p.set('sort', next.sort);
    setParams(p, { replace: true });
  }

  const active =
    Boolean(filters.search) ||
    filters.categories.length > 0 ||
    filters.ingredientIds.length > 0 ||
    filters.owners.length > 0 ||
    filters.neverCooked;
  return { filters, update, active };
}

export function DishesPage() {
  const dishes = useDishes();
  const ingredients = useIngredients();
  const { filters, update, active } = useDishFilters();
  const todayIso = useToday();
  const shared = useIsShared();
  const { members, member } = useHousehold();
  const uid = member?.uid ?? null;
  const owners = useMemo(() => collectOwners(dishes.data, members), [dishes.data, members]);

  const ingredientNames = useMemo(
    () => new Map(ingredients.data.map((i) => [i.id, i.name])),
    [ingredients.data],
  );
  const categories = useMemo(() => collectCategories(dishes.data), [dishes.data]);
  const ingredientOptions = useMemo<Option[]>(
    () => ingredients.data.map((i) => ({ value: i.id, label: i.name })),
    [ingredients.data],
  );
  // Typing in the search box stays responsive: the list catches up a moment later.
  const deferredFilters = useDeferredValue(filters);
  const visible = useMemo(
    () => filterDishes(dishes.data, ingredients.data, deferredFilters),
    [dishes.data, ingredients.data, deferredFilters],
  );

  const newDishLink = (
    <Link to="/dishes/new" aria-label="New dish" className={`${primaryButton} px-3 sm:px-4`}>
      <span aria-hidden="true" className="text-xl leading-none">
        +
      </span>
      {/* Short on phones so the page title still fits. */}
      <span className="sm:hidden">New</span>
      <span className="hidden sm:inline">New dish</span>
    </Link>
  );

  const loading = dishes.loading || ingredients.loading;
  const error = dishes.error ?? ingredients.error;

  return (
    <>
      <PageHeader title="Dishes">
        <Link to="/ingredients" className={`${secondaryButton} px-3`}>
          Ingredients
        </Link>
        {dishes.data.length > 0 && newDishLink}
      </PageHeader>
      <ReminderBanner />
      <div className="px-4 pt-4 empty:hidden md:px-8">
        <InstallHint />
      </div>

      <div className="space-y-4 px-4 py-4 md:px-8 md:py-6">
        {error ? (
          <LoadError what="your dishes" error={error} />
        ) : loading ? (
          <CardGridSkeleton />
        ) : dishes.data.length === 0 ? (
          <div className="mx-auto max-w-sm py-16 text-center">
            <p className="text-lg font-medium">No dishes yet</p>
            <p className="mt-1 text-stone-600">Start your collection with a dish you cook often.</p>
            <Link to="/dishes/new" className={`${primaryButton} mt-6`}>
              Add your first dish
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <input
                type="search"
                aria-label="Search dishes"
                placeholder="Search title, ingredients, categories, notes…"
                value={filters.search}
                onChange={(e) => update({ search: e.target.value })}
                className="block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
              />

              <CategoryFilter
                categories={categories}
                selected={filters.categories}
                onChange={(categories) => update({ categories })}
                className="-mx-4 px-4 md:mx-0 md:flex-wrap md:px-0"
              />
              {shared && (
                <OwnerFilter
                  owners={owners}
                  selected={filters.owners}
                  onChange={(owners) => update({ owners })}
                  myUid={uid}
                  className="-mx-4 px-4 md:mx-0 md:flex-wrap md:px-0"
                />
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 sm:flex-1">
                  <Select<Option, true>
                    isMulti
                    aria-label="Filter by ingredients"
                    placeholder="Filter by ingredients…"
                    options={ingredientOptions}
                    value={ingredientOptions.filter((o) => filters.ingredientIds.includes(o.value))}
                    onChange={(selected) => update({ ingredientIds: selected.map((o) => o.value) })}
                    theme={selectTheme}
                    styles={selectStyles<Option, true>()}
                    components={selectComponents}
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <div
                    role="group"
                    aria-label="Ingredient match"
                    className="inline-flex shrink-0 rounded-lg border border-stone-300 bg-white p-0.5"
                  >
                    {(['all', 'any'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={filters.ingredientMatch === mode}
                        onClick={() => update({ ingredientMatch: mode })}
                        className={`min-h-11 min-w-11 rounded-md px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
                          filters.ingredientMatch === mode
                            ? 'text-on-accent bg-green-700'
                            : 'text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {mode === 'all' ? 'All' : 'Any'}
                      </button>
                    ))}
                  </div>
                  <select
                    aria-label="Sort dishes"
                    value={filters.sort}
                    onChange={(e) => update({ sort: e.target.value as DishSort })}
                    className="min-h-11 flex-1 rounded-lg border border-stone-300 bg-white px-3 focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
                  >
                    <option value="title">Title A–Z</option>
                    <option value="newest">Newest first</option>
                    <option value="lastCooked">Last cooked (oldest first)</option>
                  </select>
                  <button
                    type="button"
                    aria-pressed={filters.neverCooked}
                    onClick={() => update({ neverCooked: !filters.neverCooked })}
                    className={`min-h-11 shrink-0 rounded-lg border px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
                      filters.neverCooked
                        ? 'text-on-accent border-green-700 bg-green-700'
                        : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    Never cooked
                  </button>
                </div>
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-stone-600">No dishes match these filters.</p>
                {active && (
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        search: '',
                        categories: [],
                        ingredientIds: [],
                        owners: [],
                        neverCooked: false,
                      })
                    }
                    className={`${secondaryButton} mt-4`}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <p className="text-sm text-stone-500" aria-live="polite">
                  {visible.length} of {dishes.data.length} dishes
                </p>
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {visible.map((dish) => (
                    <li key={dish.id}>
                      <DishCard dish={dish} ingredientNames={ingredientNames} todayIso={todayIso} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
