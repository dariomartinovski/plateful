import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { PageHeader } from '../../app/PageHeader';
import { LoadError } from '../../app/ui/LoadError';
import { ListSkeleton } from '../../app/ui/Skeleton';
import { useToast } from '../../app/toast/toastContext';
import { ConfirmDialog } from '../../app/ui/ConfirmDialog';
import { Switch } from '../../app/ui/Switch';
import { addDays, formatDayShort } from '../../lib/dates';
import { buildPrepList, maxPrepLeadDays } from '../../lib/prep';
import { formatRangeLabel, prepWindow, resolveRange, type RangeChoice } from '../../lib/ranges';
import {
  arrangeShoppingList,
  buildShoppingList,
  shoppingCheckId,
  type ShoppingItem,
} from '../../lib/shopping';
import { useUid } from '../auth/AuthContext';
import { useDishes } from '../dishes/useDishes';
import { useIngredients } from '../ingredients/useIngredients';
import { usePlan } from '../planner/usePlan';
import { useToday } from '../planner/useToday';
import { saveSettings } from '../settings/settingsApi';
import { useSettings } from '../settings/useSettings';
import { clearChecks, setCheck } from './checksApi';
import { PrepList } from './PrepList';
import { RangePicker } from './RangePicker';
import { loadRangeChoice, saveRangeChoice } from './rangeStorage';
import { ReminderBanner } from './ReminderBanner';
import { ShoppingRow } from './ShoppingRow';
import { useChecks } from './useChecks';
import { useHouseholdId, useIsShared } from '../household/householdContext';

type Tab = 'buy' | 'prep';

export function ShoppingPage() {
  const uid = useUid();
  const hid = useHouseholdId();
  const shared = useIsShared();
  const todayIso = useToday();
  const settings = useSettings();
  const toast = useToast();
  const logError = toast.failed;
  const dishes = useDishes();
  const ingredients = useIngredients();

  // The last choice is remembered on this device; otherwise the settings default.
  const [storedChoice, setStoredChoice] = useState<RangeChoice | null>(() =>
    uid ? loadRangeChoice(uid) : null,
  );
  const choice: RangeChoice = storedChoice ?? { preset: settings.data.defaultRange };
  const changeChoice = (next: RangeChoice) => {
    setStoredChoice(next);
    if (uid) saveRangeChoice(uid, next);
  };
  const range = resolveRange(choice, todayIso, settings.data.weekStart);

  // Prep: dishes STARTED in the range (and the day before a future range).
  const { start: prepFrom, end: prepTo } = prepWindow(range, todayIso);
  // Read the plan far enough ahead to see dishes eaten after the range but started in it.
  const lead = maxPrepLeadDays(dishes.data);
  const plan = usePlan(prepFrom, addDays(prepTo, lead));
  const checks = useChecks(range.start, range.end);

  const [tab, setTab] = useState<Tab>('buy');
  // Starts from the settings default; a tap here only changes this visit.
  const [staplesChoice, setShowStaples] = useState<boolean | null>(null);
  const showStaples = staplesChoice ?? settings.data.showStaples;
  const [toggled, setToggled] = useState<ReadonlySet<string>>(() => new Set());
  const [confirmClear, setConfirmClear] = useState(false);
  const closeClear = useCallback(() => setConfirmClear(false), []);

  const eaten = useMemo(
    () => plan.data.filter((e) => e.date >= range.start && e.date <= range.end),
    [plan.data, range.start, range.end],
  );
  const items = useMemo(
    () =>
      buildShoppingList({
        planEntries: eaten,
        dishes: dishes.data,
        ingredients: ingredients.data,
        options: { includeStaples: showStaples, slotOrder: settings.data.slots },
      }),
    [eaten, dishes.data, ingredients.data, showStaples, settings.data.slots],
  );
  const prep = useMemo(
    () => buildPrepList(plan.data, dishes.data, ingredients.data, prepFrom, prepTo),
    [plan.data, dishes.data, ingredients.data, prepFrom, prepTo],
  );

  if (!uid || !hid) return null;

  const { toBuy, inPantry } = arrangeShoppingList(items, checks.checkedIds);
  const showBreakdown = settings.data.showBreakdown;
  const expanded = (i: ShoppingItem) => showBreakdown !== toggled.has(i.ingredientId);
  const toggleExpanded = (id: string) =>
    setToggled((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const remaining = toBuy.filter((i) => !checks.checkedIds.has(i.ingredientId)).length;
  const checkDocIds = checks.data.map((c) =>
    shoppingCheckId(c.ingredientId, c.rangeStart, c.rangeEnd),
  );

  const loading = settings.loading || dishes.loading || ingredients.loading || plan.loading;
  const error = plan.error ?? dishes.error ?? ingredients.error ?? checks.error;

  const renderRows = (list: ShoppingItem[]) => (
    <ul className="space-y-2">
      {list.map((item) => (
        <ShoppingRow
          key={item.ingredientId}
          item={item}
          checked={checks.checkedIds.has(item.ingredientId)}
          expanded={expanded(item)}
          showOwner={shared}
          onCheck={(checked) =>
            setCheck(hid, item.ingredientId, range.start, range.end, checked).catch(
              logError('Could not save check'),
            )
          }
          onToggleExpanded={() => toggleExpanded(item.ingredientId)}
        />
      ))}
    </ul>
  );

  const tabButton = (value: Tab, label: string, count: number) => (
    <button
      type="button"
      role="tab"
      id={`tab-${value}`}
      aria-selected={tab === value}
      aria-controls={`panel-${value}`}
      onClick={() => setTab(value)}
      className={`min-h-11 flex-1 rounded-lg px-4 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none sm:flex-none ${
        tab === value ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
      }`}
    >
      {label}
      <span className="ml-1.5 rounded-full bg-stone-200/70 px-1.5 text-xs">{count}</span>
    </button>
  );

  return (
    <>
      <PageHeader
        title="Shopping"
        toolbar={<RangePicker choice={choice} range={range} onChange={changeChoice} />}
      />
      <ReminderBanner showLink={false} />

      <div className="mx-auto max-w-2xl px-4 py-4 md:px-8">
        {error ? (
          <LoadError what="your shopping list" error={error} />
        ) : loading ? (
          <ListSkeleton label="Loading shopping list…" />
        ) : (
          <>
            <div
              role="tablist"
              aria-label="Shopping and prep"
              className="flex gap-1 rounded-xl bg-stone-100 p-1"
            >
              {tabButton('buy', 'Buy', remaining)}
              {tabButton('prep', 'Prep', prep.length)}
            </div>

            {tab === 'buy' ? (
              <div role="tabpanel" id="panel-buy" aria-labelledby="tab-buy" className="mt-4">
                {eaten.length === 0 ? (
                  <EmptyPlan label={formatRangeLabel(range)} date={range.start} />
                ) : (
                  <>
                    <div className="mb-3 flex flex-wrap items-center gap-x-4">
                      <Switch
                        checked={showStaples}
                        onChange={setShowStaples}
                        label="Show staples"
                      />
                      <Switch
                        checked={showBreakdown}
                        onChange={(value) =>
                          saveSettings({ householdId: hid, uid }, { showBreakdown: value }).catch(
                            logError('Could not save setting'),
                          )
                        }
                        label="Always show breakdown"
                      />
                      {checkDocIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setConfirmClear(true)}
                          className="ml-auto min-h-11 text-sm font-medium text-green-700 underline underline-offset-2"
                        >
                          Clear checks
                        </button>
                      )}
                    </div>

                    {items.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-stone-600">
                        The planned dishes have no ingredients to buy
                        {showStaples ? '.' : ' (staples are hidden).'}
                      </p>
                    ) : (
                      <div className="space-y-6">
                        {toBuy.length > 0 && renderRows(toBuy)}
                        {toBuy.length > 0 && remaining === 0 && (
                          <p className="text-center text-sm font-medium text-green-700">
                            You have everything. 🎉
                          </p>
                        )}
                        {inPantry.length > 0 && (
                          <section aria-labelledby="have-heading" className="opacity-60">
                            <h2
                              id="have-heading"
                              className="mb-2 text-sm font-semibold tracking-wide text-stone-600 uppercase"
                            >
                              You have this
                            </h2>
                            {renderRows(inPantry)}
                          </section>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div role="tabpanel" id="panel-prep" aria-labelledby="tab-prep" className="mt-4">
                <p className="mb-4 text-sm text-stone-600">
                  Dishes to start ahead between {formatDayShort(prepFrom)}
                  {prepFrom === prepTo ? '' : ` and ${formatDayShort(prepTo)}`}.
                </p>
                {prep.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-stone-600">
                    Nothing needs to be started early. Dishes with a prep lead time show up here.
                  </p>
                ) : (
                  <PrepList items={prep} today={todayIso} />
                )}
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear checks?"
        confirmLabel="Clear checks"
        onConfirm={() => {
          clearChecks(hid, checkDocIds).catch(logError('Could not clear checks'));
          toast.success('Checks cleared.');
          setConfirmClear(false);
        }}
        onCancel={closeClear}
      >
        Untick all {checkDocIds.length} {checkDocIds.length === 1 ? 'item' : 'items'} for{' '}
        {formatRangeLabel(range)}.
      </ConfirmDialog>
    </>
  );
}

function EmptyPlan({ label, date }: { label: string; date: string }) {
  return (
    <div className="py-12 text-center">
      <p className="font-medium text-stone-800">Nothing planned for {label}</p>
      <p className="mt-1 text-stone-600">Plan some meals and their ingredients will appear here.</p>
      <Link
        to={`/planner?date=${date}`}
        className="mt-4 inline-block font-medium text-green-700 underline underline-offset-2"
      >
        Open the planner
      </Link>
    </div>
  );
}
