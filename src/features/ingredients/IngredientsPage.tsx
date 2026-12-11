import { useCallback, useMemo, useState } from 'react';

import { PageHeader } from '../../app/PageHeader';
import { LoadError } from '../../app/ui/LoadError';
import { ListSkeleton } from '../../app/ui/Skeleton';
import { useToast } from '../../app/toast/toastContext';
import { iconButton, secondaryButton } from '../../app/ui/buttons';
import { ConfirmDialog } from '../../app/ui/ConfirmDialog';
import { Switch } from '../../app/ui/Switch';
import { countUsage, findDuplicateGroups, type DishLinesUpdate } from '../../lib/ingredients';
import type { Ingredient } from '../../types';
import { useDishes } from '../dishes/useDishes';
import { findIngredientByName } from './ingredientNames';
import { deleteIngredient, mergeIngredient, updateIngredient } from './ingredientsApi';
import { MergeSheet } from './MergeSheet';
import { useIngredients } from './useIngredients';
import { EmptyState } from '../../app/ui/EmptyState';
import { useHouseholdId } from '../household/householdContext';

type Sort = 'name' | 'used' | 'unused';

interface Merging {
  source: Ingredient;
  targetId?: string;
}

const byName = (a: Ingredient, b: Ingredient) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

export function IngredientsPage() {
  const hid = useHouseholdId();
  const ingredients = useIngredients();
  const dishes = useDishes();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('name');
  const [merging, setMerging] = useState<Merging | null>(null);
  const [deleting, setDeleting] = useState<Ingredient | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const closeMerge = useCallback(() => setMerging(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);

  const usage = useMemo(() => countUsage(dishes.data), [dishes.data]);
  const duplicates = useMemo(
    () => findDuplicateGroups(ingredients.data, usage),
    [ingredients.data, usage],
  );

  const term = search.trim().toLowerCase();
  const visible = useMemo(() => {
    const used = (i: Ingredient) => usage.get(i.id) ?? 0;
    return ingredients.data
      .filter((i) => !term || i.nameLower.includes(term))
      .sort((a, b) =>
        sort === 'used'
          ? used(b) - used(a) || byName(a, b)
          : sort === 'unused'
            ? used(a) - used(b) || byName(a, b)
            : byName(a, b),
      );
  }, [ingredients.data, usage, term, sort]);

  if (!hid) return null;

  const fail = toast.failed;
  const used = (i: Ingredient) => usage.get(i.id) ?? 0;

  async function merge(source: Ingredient, target: Ingredient, updates: DishLinesUpdate[]) {
    setBusy(true);
    try {
      // Offline, the write is queued: don't wait for the server before closing.
      const done = mergeIngredient(hid!, source.id, updates);
      done.catch(fail('Could not merge the ingredients'));
      setMerging(null);
      toast.success(`Merged ${source.name} into ${target.name}.`);
    } catch (error) {
      fail('Could not merge the ingredients')(error);
    } finally {
      setBusy(false);
    }
  }

  const loading = ingredients.loading || dishes.loading;
  const error = ingredients.error ?? dishes.error;

  return (
    <>
      <PageHeader title="Ingredients" back="/settings" />

      <div className="mx-auto max-w-2xl space-y-4 px-4 py-4 md:px-8">
        {error ? (
          <LoadError what="your ingredients" error={error} />
        ) : loading ? (
          <ListSkeleton label="Loading ingredients…" />
        ) : ingredients.data.length === 0 ? (
          <EmptyState
            title="No ingredients yet"
            action={{ to: '/dishes/new', label: 'Add a dish' }}
          >
            Ingredients are created as you write your dishes.
          </EmptyState>
        ) : (
          <>
            {duplicates.length > 0 && (
              <section
                aria-labelledby="duplicates-title"
                className="rounded-xl border border-amber-200 bg-amber-50 p-4"
              >
                <h2 id="duplicates-title" className="font-semibold text-amber-900">
                  Possible duplicates
                </h2>
                <ul className="mt-2 space-y-2">
                  {duplicates.map(([keep, ...others]) =>
                    !keep
                      ? null
                      : others.map((other) => (
                          <li key={other.id} className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="min-w-0 flex-1">
                              “{other.name}” and “{keep.name}”
                            </span>
                            <button
                              type="button"
                              onClick={() => setMerging({ source: other, targetId: keep.id })}
                              className={`${secondaryButton} px-3 text-sm`}
                            >
                              Merge into {keep.name}
                            </button>
                          </li>
                        )),
                  )}
                </ul>
              </section>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="search"
                aria-label="Search ingredients"
                placeholder="Search ingredients…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none sm:flex-1"
              />
              <select
                aria-label="Sort ingredients"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
              >
                <option value="name">Name A–Z</option>
                <option value="used">Most used</option>
                <option value="unused">Unused first</option>
              </select>
            </div>

            <p className="text-sm text-stone-500" aria-live="polite">
              {visible.length} of {ingredients.data.length} ingredients
            </p>

            <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
              {visible.map((i) => (
                <IngredientRow
                  key={i.id}
                  ingredient={i}
                  usage={used(i)}
                  all={ingredients.data}
                  onRename={(name) => {
                    updateIngredient(hid, i.id, { name }).catch(fail('Could not rename'));
                    toast.success(`Renamed to ${name}.`);
                  }}
                  onStaple={(isStaple) =>
                    updateIngredient(hid, i.id, { isStaple }).catch(fail('Could not save'))
                  }
                  onMerge={(targetId) => setMerging({ source: i, targetId })}
                  onDelete={() => setDeleting(i)}
                />
              ))}
            </ul>
          </>
        )}
      </div>

      {merging && (
        <MergeSheet
          source={merging.source}
          initialTargetId={merging.targetId}
          ingredients={ingredients.data}
          dishes={dishes.data}
          busy={busy}
          onMerge={(target, updates) => void merge(merging.source, target, updates)}
          onClose={closeMerge}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        danger
        title={`Delete ${deleting?.name ?? ''}?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleting) {
            deleteIngredient(hid, deleting.id).catch(fail('Could not delete'));
            toast.success(`Deleted ${deleting.name}.`);
          }
          setDeleting(null);
        }}
        onCancel={closeDelete}
      >
        No dishes use it. This cannot be undone.
      </ConfirmDialog>
    </>
  );
}

interface IngredientRowProps {
  ingredient: Ingredient;
  usage: number;
  all: readonly Ingredient[];
  onRename: (name: string) => void;
  onStaple: (isStaple: boolean) => void;
  onMerge: (targetId?: string) => void;
  onDelete: () => void;
}

function IngredientRow({
  ingredient: i,
  usage,
  all,
  onRename,
  onStaple,
  onMerge,
  onDelete,
}: IngredientRowProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const editing = draft !== null;
  const trimmed = draft?.trim() ?? '';
  const clash = editing
    ? findIngredientByName(
        all.filter((o) => o.id !== i.id),
        trimmed,
      )
    : undefined;

  function save() {
    if (!trimmed || clash) return;
    if (trimmed !== i.name) onRename(trimmed);
    setDraft(null);
  }

  if (editing) {
    return (
      <li className="space-y-2 px-4 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            autoFocus
            aria-label={`New name for ${i.name}`}
            aria-invalid={Boolean(clash) || !trimmed}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
            className="block min-h-11 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none aria-[invalid=true]:border-red-600"
          />
          <button
            type="submit"
            disabled={!trimmed || Boolean(clash)}
            className={`${secondaryButton} px-3`}
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setDraft(null)}
            className={`${secondaryButton} px-3`}
          >
            Cancel
          </button>
        </form>
        {clash && (
          <p role="alert" className="text-sm text-red-700">
            “{clash.name}” already exists.{' '}
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                onMerge(clash.id);
              }}
              className="font-medium underline underline-offset-2"
            >
              Merge into {clash.name} instead
            </button>
          </p>
        )}
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-medium break-words">{i.name}</p>
        <p className="text-xs text-stone-500">
          {usage === 0 ? 'Not used' : `Used in ${usage} ${usage === 1 ? 'dish' : 'dishes'}`}
          {(i.inPantry || i.isStaple) && (
            <span className="ml-2 rounded bg-green-50 px-1.5 py-0.5 font-medium text-green-800">
              {i.isStaple ? 'Always available' : 'In pantry'}
            </span>
          )}
        </p>
      </div>
      <div className="flex items-center">
        <Switch checked={i.isStaple} onChange={onStaple} label="Staple" />
        <button
          type="button"
          onClick={() => setDraft(i.name)}
          aria-label={`Rename ${i.name}`}
          title="Rename"
          className={iconButton}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-5"
            aria-hidden="true"
          >
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => onMerge()}
          aria-label={`Merge ${i.name} into another ingredient`}
          title="Merge into another ingredient"
          className={iconButton}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-5"
            aria-hidden="true"
          >
            <path d="M6 3v6a6 6 0 0 0 6 6h6M18 3v6M15 18l3-3-3-3" />
          </svg>
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={usage > 0}
          aria-label={`Delete ${i.name}`}
          title={
            usage > 0
              ? 'Used by dishes: merge it instead, or remove it from those dishes first'
              : 'Delete'
          }
          className={iconButton}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-5"
            aria-hidden="true"
          >
            <path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
          </svg>
        </button>
      </div>
    </li>
  );
}
