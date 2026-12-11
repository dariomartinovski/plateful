import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Day } from 'date-fns';

import { PageHeader } from '../../app/PageHeader';
import { InstallHint } from '../../app/pwa/InstallHint';
import { LoadError } from '../../app/ui/LoadError';
import { ListSkeleton } from '../../app/ui/Skeleton';
import { useToast } from '../../app/toast/toastContext';
import { secondaryButton } from '../../app/ui/buttons';
import { Switch } from '../../app/ui/Switch';
import { RANGE_LABELS } from '../../lib/ranges';
import type { SlotChanges } from '../../lib/slots';
import type { DefaultRange } from '../../types';
import { useAuth } from '../auth/AuthContext';
import { useAllPlanEntries } from '../planner/usePlan';
import { exportAllData } from './exportAllData';
import { saveSettings, saveSlots } from './settingsApi';
import { SlotEditor } from './SlotEditor';
import { useSettings } from './useSettings';
import { useHousehold } from '../household/householdContext';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const RANGES: DefaultRange[] = ['tomorrow', 'next2days', 'thisWeek'];

const selectClass =
  'block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none sm:w-56';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function SettingsPage() {
  const { user, signOut } = useAuth();
  const uid = user?.uid ?? null;
  const { householdId: hid, household } = useHousehold();
  const [onlyMyDishes, setOnlyMyDishes] = useState(false);
  const settings = useSettings();
  const plan = useAllPlanEntries();
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const entryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of plan.data) counts.set(e.slot, (counts.get(e.slot) ?? 0) + 1);
    return counts;
  }, [plan.data]);

  if (!uid || !hid) return null;
  const s = settings.data;

  const fail = toast.failed;
  const save = (patch: Parameters<typeof saveSettings>[1]) =>
    saveSettings({ householdId: hid, uid }, patch).catch(fail('Could not save the setting'));

  function saveMeals(changes: SlotChanges) {
    saveSlots(hid!, changes, plan.data).catch(fail('Could not save the meals'));
    toast.success('Meals saved.');
  }

  async function exportData() {
    setExporting(true);
    try {
      await exportAllData(hid!, uid!, { onlyMyDishes });
    } catch (error) {
      fail('Could not export your data')(error);
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader title="Settings" />
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-4 md:px-8 md:py-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4">
          <div className="min-w-0">
            <p className="text-sm text-stone-500">Signed in as</p>
            <p className="truncate font-medium">{user?.displayName ?? user?.email}</p>
            {user?.displayName && <p className="truncate text-sm text-stone-500">{user.email}</p>}
          </div>
          <button type="button" onClick={() => void signOut()} className={secondaryButton}>
            Sign out
          </button>
        </div>

        <Section title="Household">
          <div className="flex flex-wrap items-center gap-3">
            <div className="mr-auto min-w-0">
              <p className="truncate font-medium">{household?.name}</p>
              <p className="text-sm text-stone-500">
                {(household?.memberUids.length ?? 1) === 1
                  ? 'Just you'
                  : `${household?.memberUids.length} members`}
              </p>
            </div>
            <Link to="/settings/household" className={secondaryButton}>
              Household
            </Link>
            {(household?.memberUids.length ?? 1) === 1 && (
              <Link to="/settings/join" className={secondaryButton}>
                Join a household
              </Link>
            )}
          </div>
        </Section>

        {settings.error && (
          <LoadError what="your settings (the defaults are shown)" error={settings.error} />
        )}

        {settings.loading ? (
          <ListSkeleton rows={5} label="Loading settings…" />
        ) : (
          <>
            <Section title="Planner">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-stone-700">
                  Week starts on
                </span>
                <select
                  value={s.weekStart}
                  onChange={(e) => save({ weekStart: Number(e.target.value) as Day })}
                  className={selectClass}
                >
                  {WEEKDAYS.map((name, day) => (
                    <option key={name} value={day}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <p className="mb-1 text-sm font-medium text-stone-700">Meals of the day</p>
                <SlotEditor
                  key={s.slots.join('\n')}
                  slots={s.slots}
                  entryCounts={entryCounts}
                  onSave={saveMeals}
                />
              </div>
            </Section>

            <Section title="Shopping list">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-stone-700">Default range</span>
                <select
                  value={s.defaultRange}
                  onChange={(e) => save({ defaultRange: e.target.value as DefaultRange })}
                  className={selectClass}
                >
                  {RANGES.map((r) => (
                    <option key={r} value={r}>
                      {RANGE_LABELS[r]}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-sm text-stone-500">
                  Used until you pick another range on the shopping list on this device.
                </span>
              </label>
              <div className="flex flex-col items-start">
                <Switch
                  checked={s.showBreakdown}
                  onChange={(showBreakdown) => save({ showBreakdown })}
                  label="Always show which dishes need each item"
                />
                <Switch
                  checked={s.showStaples}
                  onChange={(showStaples) => save({ showStaples })}
                  label="Show staples by default"
                />
              </div>
            </Section>

            <InstallHint always />

            <Section title="Your data">
              <div className="flex flex-wrap gap-2">
                <Link to="/ingredients" className={secondaryButton}>
                  Manage ingredients
                </Link>
                <button
                  type="button"
                  onClick={() => void exportData()}
                  disabled={exporting}
                  className={secondaryButton}
                >
                  {exporting ? 'Exporting…' : 'Export all data as JSON'}
                </button>
              </div>
              {(household?.memberUids.length ?? 1) > 1 && (
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={onlyMyDishes}
                    onChange={(e) => setOnlyMyDishes(e.target.checked)}
                    className="size-5 accent-green-700"
                  />
                  Only my dishes (everything else is the whole household)
                </label>
              )}
            </Section>
          </>
        )}
      </div>
    </>
  );
}
