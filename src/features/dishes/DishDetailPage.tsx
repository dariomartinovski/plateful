import { useCallback, useState } from 'react';

import { formatDayShort } from '../../lib/dates';
import { formatLastCooked } from '../../lib/lastCooked';
import type { IsoDate } from '../../types';
import { Link, useNavigate, useParams } from 'react-router';

import { PageHeader } from '../../app/PageHeader';
import { LoadError } from '../../app/ui/LoadError';
import { PageSkeleton } from '../../app/ui/Skeleton';
import { useToast } from '../../app/toast/toastContext';
import { ConfirmDialog } from '../../app/ui/ConfirmDialog';
import { dangerButton, primaryButton, secondaryButton } from '../../app/ui/buttons';
import { useIngredients } from '../ingredients/useIngredients';
import { AddToPlanSheet } from '../planner/AddToPlanSheet';
import { addPlanEntry } from '../planner/planApi';
import { usePlanEntriesForDish } from '../planner/usePlan';
import { useToday } from '../planner/useToday';
import { useSettings } from '../settings/useSettings';
import { CategoryChips } from './CategoryChips';
import { addDish, deleteDishWithPlanEntries } from './dishesApi';
import { duplicateDishInput } from '../../lib/ownership';
import { OwnerLabel } from './OwnerLabel';
import { DishPlaceholder } from './DishPlaceholder';
import { formatQuantity } from './formatLine';
import { lastCookedDay } from './lastCookedDay';
import { useDishes } from './useDishes';
import {
  useCanManageDish,
  useCurrentPerson,
  useHouseholdId,
  useIsShared,
} from '../household/householdContext';

export function DishDetailPage() {
  const { id } = useParams();
  const hid = useHouseholdId();
  const me = useCurrentPerson();
  const navigate = useNavigate();
  const toast = useToast();
  const dishes = useDishes();
  const ingredients = useIngredients();
  const planEntries = usePlanEntriesForDish(id);
  const [confirming, setConfirming] = useState(false);
  const closeDialog = useCallback(() => setConfirming(false), []);
  const settings = useSettings();
  const todayIso = useToday();
  const [adding, setAdding] = useState(false);
  const closeAdding = useCallback(() => setAdding(false), []);
  const [added, setAdded] = useState<{ date: IsoDate; slot: string } | null>(null);
  const [addError, setAddError] = useState(false);
  const canManage = useCanManageDish();
  const shared = useIsShared();

  const dish = dishes.data.find((d) => d.id === id);

  if (dishes.loading)
    return (
      <>
        <PageHeader title="Dish" back="/dishes" />
        <PageSkeleton label="Loading dish…" />
      </>
    );
  if (dishes.error)
    return (
      <>
        <PageHeader title="Dish" back="/dishes" />
        <div className="p-4 md:p-8">
          <LoadError what="this dish" error={dishes.error} />
        </div>
      </>
    );
  if (!dish || !hid || !me) {
    return (
      <>
        <PageHeader title="Dish not found" back="/dishes" />
        <div className="px-4 py-12 text-center md:px-8">
          <p className="text-stone-600">This dish does not exist or was deleted.</p>
          <Link to="/dishes" className={`${primaryButton} mt-4`}>
            Back to dishes
          </Link>
        </div>
      </>
    );
  }

  const names = new Map(ingredients.data.map((i) => [i.id, i.name]));
  const plannedCount = planEntries.data.length;

  function handleDelete() {
    if (!dish || !hid) return;
    deleteDishWithPlanEntries(
      hid,
      dish.id,
      planEntries.data.map((e) => e.id),
    ).catch(toast.failed(`Could not delete “${dish.title}”`));
    toast.success(`Deleted “${dish.title}”.`);
    // The local cache updates at once; don't wait for the server (it may be offline).
    navigate('/dishes', { replace: true });
  }

  function handleDuplicate() {
    if (!dish || !hid || !me) return;
    const { id: copyId, done } = addDish(hid, me, duplicateDishInput(dish));
    done.catch(toast.failed(`Could not duplicate “${dish.title}”`));
    toast.success('Duplicated. The copy is yours to edit.');
    navigate(`/dishes/${copyId}`);
  }

  function handleAdd(date: IsoDate, slot: string) {
    if (!dish || !hid || !me) return;
    setAddError(false);
    addPlanEntry(hid, { date, slot, dishId: dish.id }, me.uid).done.catch((error) => {
      console.error('Could not add to plan', error);
      setAdded(null);
      setAddError(true);
    });
    setAdding(false);
    setAdded({ date, slot });
  }

  return (
    <>
      <PageHeader title={dish.title} back="/dishes" />

      <article className="mx-auto max-w-2xl space-y-6 px-4 py-6 md:px-8">
        <DishPlaceholder title={dish.title} className="h-40 rounded-2xl text-6xl sm:h-56" />

        <div className="space-y-3">
          <h2 className="text-2xl font-semibold">{dish.title}</h2>
          <CategoryChips categories={dish.categories} />
          <p className="text-stone-600">
            Serves {dish.servings}
            {dish.prepLeadDays > 0 &&
              ` · Start ${dish.prepLeadDays} ${dish.prepLeadDays === 1 ? 'day' : 'days'} ahead`}
          </p>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm text-stone-500">
              {formatLastCooked(lastCookedDay(dish), todayIso)}
            </p>
            <OwnerLabel dish={dish} className="text-sm" />
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {canManage(dish) && (
            <Link to={`/dishes/${dish.id}/edit`} className={primaryButton}>
              Edit
            </Link>
          )}
          <button type="button" onClick={() => setAdding(true)} className={secondaryButton}>
            Add to plan
          </button>
          {shared && (
            <button type="button" onClick={handleDuplicate} className={secondaryButton}>
              Duplicate
            </button>
          )}
          {canManage(dish) && (
            <button type="button" onClick={() => setConfirming(true)} className={dangerButton}>
              Delete
            </button>
          )}
        </div>
        {!canManage(dish) && (
          <p className="text-sm text-stone-600">
            Only {dish.ownerName} can edit or delete this dish. Duplicate it to make your own
            version.
          </p>
        )}

        {added && (
          <p role="status" className="rounded-xl bg-green-50 px-4 py-3 text-green-900">
            Added to {added.slot}, {formatDayShort(added.date)}.{' '}
            <Link
              to={`/planner?date=${added.date}`}
              className="font-medium underline underline-offset-2"
            >
              View in planner
            </Link>
          </p>
        )}
        {addError && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-800">
            Could not add the dish to your plan. Please try again.
          </p>
        )}

        <section>
          <h3 className="mb-2 text-lg font-semibold">Ingredients</h3>
          {dish.lines.length === 0 ? (
            <p className="text-stone-500">No ingredients listed.</p>
          ) : (
            <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
              {dish.lines.map((line, i) => (
                <li key={i} className="flex items-baseline justify-between gap-4 px-4 py-3">
                  <span>{names.get(line.ingredientId) ?? 'Unknown ingredient'}</span>
                  <span className="shrink-0 text-stone-600">{formatQuantity(line)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {dish.notes && (
          <section>
            <h3 className="mb-2 text-lg font-semibold">Notes</h3>
            <p className="whitespace-pre-wrap text-stone-700">{dish.notes}</p>
          </section>
        )}
      </article>

      <ConfirmDialog
        open={confirming}
        title={`Delete "${dish.title}"?`}
        confirmLabel="Delete dish"
        danger
        busy={planEntries.loading}
        onConfirm={handleDelete}
        onCancel={closeDialog}
      >
        <p>This cannot be undone.</p>
        {plannedCount > 0 && (
          <p className="mt-2 font-medium text-stone-800">
            {plannedCount} planned {plannedCount === 1 ? 'entry uses' : 'entries use'} this dish and
            will be removed from your plan too.
          </p>
        )}
      </ConfirmDialog>

      {adding && (
        <AddToPlanSheet
          dish={dish}
          slots={settings.data.slots}
          defaultDate={todayIso}
          onAdd={handleAdd}
          onClose={closeAdding}
        />
      )}
    </>
  );
}
