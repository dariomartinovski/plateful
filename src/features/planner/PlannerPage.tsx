import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { PageHeader } from '../../app/PageHeader';
import { LoadError } from '../../app/ui/LoadError';
import { ListSkeleton } from '../../app/ui/Skeleton';
import { useToast } from '../../app/toast/toastContext';
import { iconButton, secondaryButton } from '../../app/ui/buttons';
import { useMediaQuery, WIDE_SCREEN } from '../../app/useMediaQuery';
import { planCopyWeek, type CopyMode } from '../../lib/copyWeek';
import { cookedDayFor } from '../../lib/lastCooked';
import {
  addDays,
  formatDayShort,
  formatRange,
  getWeekDays,
  isIsoDate,
  nextWeek,
  previousWeek,
} from '../../lib/dates';
import type { Dish, IsoDate, PlanEntry } from '../../types';
import { markDishCooked } from '../dishes/dishesApi';
import { lastCookedDay } from '../dishes/lastCookedDay';
import { useDishes } from '../dishes/useDishes';
import { useIngredients } from '../ingredients/useIngredients';
import { useSettings } from '../settings/useSettings';
import { CopyWeekSheet } from './CopyWeekSheet';
import { DayView } from './DayView';
import { DishPicker } from './DishPicker';
import { EntryActionsSheet, type EntryPatch } from './EntryActionsSheet';
import { ChevronIcon, CopyIcon, PanelIcon } from './icons';
import { addPlanEntry, applyPlanChanges, deletePlanEntry, updatePlanEntry } from './planApi';
import { groupEntries, visibleSlots } from './plannerModel';
import { usePlan } from './usePlan';
import { useToday } from './useToday';
import { WeekGrid } from './WeekGrid';
import { addedByName } from '../../lib/ownership';
import {
  useCurrentPerson,
  useHousehold,
  useHouseholdId,
  useIsShared,
} from '../household/householdContext';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function PlannerPage() {
  const hid = useHouseholdId();
  const me = useCurrentPerson();
  const shared = useIsShared();
  const { members } = useHousehold();
  const todayIso = useToday();
  const wide = useMediaQuery(WIDE_SCREEN);
  const settings = useSettings();
  const dishes = useDishes();
  const ingredients = useIngredients();

  // The selected day lives in the URL (?date=YYYY-MM-DD) so reloads and links keep it.
  const [params, setParams] = useSearchParams();
  const param = params.get('date');
  const selected = param && isIsoDate(param) ? param : todayIso;
  const selectDate = useCallback(
    (date: IsoDate) => setParams(date === todayIso ? {} : { date }, { replace: true }),
    [setParams, todayIso],
  );

  const days = getWeekDays(selected, settings.data.weekStart);
  const weekStart = days[0]!;
  const weekEnd = days[6]!;
  // One live query covers last week too, for "Copy last week".
  const plan = usePlan(addDays(weekStart, -7), weekEnd);

  const dishesById = useMemo(() => new Map(dishes.data.map((d) => [d.id, d])), [dishes.data]);
  const thisWeek = plan.data.filter((e) => e.date >= weekStart);
  const lastWeek = plan.data.filter((e) => e.date < weekStart);
  const groups = groupEntries(thisWeek, dishesById);
  const slots = visibleSlots(settings.data.slots, thisWeek);

  const [picker, setPicker] = useState<{ date: IsoDate; slot: string } | null>(null);
  const [openEntryId, setOpenEntryId] = useState<string | null>(null);
  const [copyAsk, setCopyAsk] = useState(false);
  // The dish panel starts open only where the week still fits beside it.
  const [showPanel, setShowPanel] = useState(
    () => window.matchMedia('(min-width: 1280px)').matches,
  );
  const toast = useToast();
  const closePicker = useCallback(() => setPicker(null), []);
  const closeEntry = useCallback(() => setOpenEntryId(null), []);
  const closeCopy = useCallback(() => setCopyAsk(false), []);

  const report = toast.failed;

  const openEntry = plan.data.find((e) => e.id === openEntryId);
  /** Cooked when the dish's last cooked day is on or after this entry (or today, for future entries). */
  const isCooked = (entry: PlanEntry) => {
    const dish = dishesById.get(entry.dishId);
    return dish ? cookedDayFor(entry.date, lastCookedDay(dish), todayIso) === null : false;
  };

  if (!hid || !me) return null;

  function addEntry(dish: Dish, date: IsoDate, slot: string) {
    addPlanEntry(hid!, { date, slot, dishId: dish.id }, me!.uid).done.catch(
      report('Could not add the dish'),
    );
  }

  function moveEntry(entry: PlanEntry, date: IsoDate, slot: string) {
    updatePlanEntry(hid!, entry.id, { date, slot }).catch(report('Could not move the dish'));
  }

  function saveEntry(entry: PlanEntry, patch: EntryPatch) {
    updatePlanEntry(hid!, entry.id, patch).catch(report('Could not save the change'));
    setOpenEntryId(null);
    if (patch.date && (patch.date < weekStart || patch.date > weekEnd))
      toast.success(`Moved to ${formatDayShort(patch.date)}.`);
  }

  function markCooked(entry: PlanEntry) {
    const dish = dishesById.get(entry.dishId);
    setOpenEntryId(null);
    if (!dish) return;
    const day = cookedDayFor(entry.date, lastCookedDay(dish), todayIso);
    if (!day) return;
    markDishCooked(hid!, dish.id, day).catch(report('Could not mark as cooked'));
    toast.success(`Marked ${dish.title} as cooked.`);
  }

  function removeEntry(entry: PlanEntry) {
    deletePlanEntry(hid!, entry.id).catch(report('Could not remove the dish'));
    setOpenEntryId(null);
  }

  function copyLastWeek(mode: CopyMode) {
    setCopyAsk(false);
    const changes = planCopyWeek(lastWeek, thisWeek, mode);
    if (changes.create.length === 0 && changes.deleteIds.length === 0) {
      toast.show('Everything from last week is already planned.');
      return;
    }
    applyPlanChanges(hid!, changes, me!.uid).catch(report('Could not copy last week'));
    toast.success(`Copied ${plural(changes.create.length, 'dish')} from last week.`);
  }

  function startCopy() {
    if (lastWeek.length === 0) toast.show('Last week has nothing planned to copy.');
    else if (thisWeek.length === 0) copyLastWeek('merge');
    else setCopyAsk(true);
  }

  // Only the first load blocks the page. Changing weeks starts a new query; the
  // grid stays on screen and its entries fill in from the cache a moment later.
  const loading = settings.loading || dishes.loading;
  const error = plan.error ?? dishes.error;

  const toolbar = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => selectDate(previousWeek(selected))}
          aria-label="Previous week"
          title="Previous week"
          className={iconButton}
        >
          <ChevronIcon direction="left" />
        </button>
        <p className="min-w-[10.5rem] text-center font-medium text-stone-800" aria-live="polite">
          {formatRange(weekStart, weekEnd)}
        </p>
        <button
          type="button"
          onClick={() => selectDate(nextWeek(selected))}
          aria-label="Next week"
          title="Next week"
          className={iconButton}
        >
          <ChevronIcon direction="right" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => selectDate(todayIso)}
        disabled={selected === todayIso}
        className={`${secondaryButton} min-h-11 px-3`}
      >
        Today
      </button>
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={startCopy}
          disabled={loading || plan.loading}
          className={`${secondaryButton} min-h-11 px-3`}
        >
          <CopyIcon />
          Copy last week
        </button>
        {wide && (
          <button
            type="button"
            onClick={() => setShowPanel((v) => !v)}
            aria-pressed={showPanel}
            aria-label={showPanel ? 'Hide dish panel' : 'Show dish panel'}
            title={showPanel ? 'Hide dish panel' : 'Show dish panel'}
            className={`${iconButton} ${showPanel ? 'bg-stone-100 text-stone-800' : ''}`}
          >
            <PanelIcon />
          </button>
        )}
      </div>
    </div>
  );

  const viewProps = {
    days,
    selected,
    todayIso,
    slots,
    groups,
    dishesById,
    onSelectDate: selectDate,
    onAdd: (date: IsoDate, slot: string) => setPicker({ date, slot }),
    onOpenEntry: (entry: PlanEntry) => setOpenEntryId(entry.id),
  };

  return (
    <>
      <PageHeader title="Planner" toolbar={toolbar} />

      {error ? (
        <div className="p-4 md:p-8">
          <LoadError what="your plan" error={error} />
        </div>
      ) : loading ? (
        <div className="p-4 md:p-8">
          <ListSkeleton rows={4} label="Loading plan…" />
        </div>
      ) : wide ? (
        <WeekGrid
          {...viewProps}
          dishes={dishes.data}
          ingredients={ingredients.data}
          showPanel={showPanel}
          onDropDish={addEntry}
          onMoveEntry={moveEntry}
        />
      ) : (
        <DayView {...viewProps} />
      )}

      {picker && (
        <DishPicker
          title={`Add to ${picker.slot}`}
          subtitle={formatDayShort(picker.date)}
          dishes={dishes.data}
          ingredients={ingredients.data}
          onPick={(dish) => {
            addEntry(dish, picker.date, picker.slot);
            setPicker(null);
          }}
          onClose={closePicker}
        />
      )}

      {openEntry && (
        <EntryActionsSheet
          key={openEntry.id}
          entry={openEntry}
          dish={dishesById.get(openEntry.dishId)}
          slots={settings.data.slots}
          onSave={(patch) => saveEntry(openEntry, patch)}
          onRemove={() => removeEntry(openEntry)}
          onMarkCooked={() => markCooked(openEntry)}
          cooked={isCooked(openEntry)}
          addedBy={shared && me ? addedByName(openEntry.addedByUid, me.uid, members) : null}
          onClose={closeEntry}
        />
      )}

      {copyAsk && (
        <CopyWeekSheet
          previousCount={lastWeek.length}
          currentCount={thisWeek.length}
          onChoose={copyLastWeek}
          onClose={closeCopy}
        />
      )}
    </>
  );
}
