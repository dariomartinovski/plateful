import { useCallback, useState } from 'react';

import { PageHeader } from '../../app/PageHeader';
import { LoadError } from '../../app/ui/LoadError';
import { ListSkeleton } from '../../app/ui/Skeleton';
import { useToast } from '../../app/toast/toastContext';
import { ConfirmDialog } from '../../app/ui/ConfirmDialog';
import { formatDayShort } from '../../lib/dates';
import type { Dish, IsoDate } from '../../types';
import { useDishes } from '../dishes/useDishes';
import { setPantry, updateIngredient } from '../ingredients/ingredientsApi';
import { useIngredients } from '../ingredients/useIngredients';
import { AddToPlanSheet } from '../planner/AddToPlanSheet';
import { addPlanEntry } from '../planner/planApi';
import { useToday } from '../planner/useToday';
import { useSettings } from '../settings/useSettings';
import { CookPanel } from './CookPanel';
import { PantryList } from './PantryList';
import { useCurrentPerson, useHouseholdId } from '../household/householdContext';

type Tab = 'pantry' | 'cook';

export function PantryPage() {
  const hid = useHouseholdId();
  const me = useCurrentPerson();
  const todayIso = useToday();
  const ingredients = useIngredients();
  const dishes = useDishes();
  const settings = useSettings();
  const [tab, setTab] = useState<Tab>('pantry');
  const [confirmClear, setConfirmClear] = useState(false);
  const [planning, setPlanning] = useState<Dish | null>(null);
  const toast = useToast();
  const closeClear = useCallback(() => setConfirmClear(false), []);
  const closePlanning = useCallback(() => setPlanning(null), []);

  if (!hid || !me) return null;

  const fail = toast.failed;

  const inPantry = ingredients.data.filter((i) => i.inPantry);
  const loading = ingredients.loading || dishes.loading;
  const error = ingredients.error ?? dishes.error;

  function addToPlan(dish: Dish, date: IsoDate, slot: string) {
    addPlanEntry(hid!, { date, slot, dishId: dish.id }, me!.uid).done.catch(
      fail('Could not add to plan'),
    );
    setPlanning(null);
    toast.success(`Added ${dish.title} to ${slot}, ${formatDayShort(date)}.`);
  }

  const tabButton = (value: Tab, label: string) => (
    <button
      type="button"
      role="tab"
      id={`tab-${value}`}
      aria-selected={tab === value}
      aria-controls={`panel-${value}`}
      onClick={() => setTab(value)}
      className={`min-h-11 flex-1 rounded-lg px-4 text-sm font-medium focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none sm:flex-none ${
        tab === value ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
      }`}
    >
      {label}
    </button>
  );

  return (
    <>
      <PageHeader title="Pantry">
        {tab === 'pantry' && inPantry.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-11 px-2 text-sm font-medium text-green-700 underline underline-offset-2"
          >
            Clear pantry
          </button>
        )}
      </PageHeader>

      <div className="mx-auto max-w-2xl px-4 py-4 md:px-8">
        <div
          role="tablist"
          aria-label="Pantry"
          className="mb-4 flex gap-1 rounded-xl bg-stone-100 p-1"
        >
          {tabButton('pantry', 'Pantry')}
          {tabButton('cook', 'What can I cook?')}
        </div>

        {error ? (
          <LoadError what="your pantry" error={error} />
        ) : loading ? (
          <ListSkeleton label="Loading pantry…" />
        ) : tab === 'pantry' ? (
          <div role="tabpanel" id="panel-pantry" aria-labelledby="tab-pantry">
            <PantryList
              ingredients={ingredients.data}
              onToggle={(id, value) =>
                updateIngredient(hid, id, { inPantry: value }).catch(
                  fail('Could not update your pantry'),
                )
              }
            />
          </div>
        ) : (
          <div role="tabpanel" id="panel-cook" aria-labelledby="tab-cook">
            <CookPanel
              dishes={dishes.data}
              ingredients={ingredients.data}
              onAddToPlan={setPlanning}
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear pantry?"
        confirmLabel="Clear pantry"
        onConfirm={() => {
          setPantry(
            hid,
            inPantry.map((i) => i.id),
            false,
          ).catch(fail('Could not clear the pantry'));
          toast.success('Pantry cleared.');
          setConfirmClear(false);
        }}
        onCancel={closeClear}
      >
        Mark all {inPantry.length} {inPantry.length === 1 ? 'ingredient' : 'ingredients'} as not in
        your pantry. Staples stay available.
      </ConfirmDialog>

      {planning && (
        <AddToPlanSheet
          dish={planning}
          slots={settings.data.slots}
          defaultDate={todayIso}
          onAdd={(date, slot) => addToPlan(planning, date, slot)}
          onClose={closePlanning}
        />
      )}
    </>
  );
}
