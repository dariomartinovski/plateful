import { useId, useState } from 'react';
import { Link } from 'react-router';

import { dangerButton, primaryButton, secondaryButton } from '../../app/ui/buttons';
import { Sheet } from '../../app/ui/Sheet';
import { formatDayShort, isIsoDate } from '../../lib/dates';
import type { Dish, PlanEntry } from '../../types';
import { PlanTargetFields } from './PlanTargetFields';

export type EntryPatch = Partial<Pick<PlanEntry, 'date' | 'slot' | 'servingsOverride'>>;

interface EntryActionsSheetProps {
  entry: PlanEntry;
  dish: Dish | undefined;
  slots: readonly string[];
  onSave: (patch: EntryPatch) => void;
  onRemove: () => void;
  /** Records the dish as cooked on this entry's day. */
  onMarkCooked: () => void;
  /** True when the dish is already recorded as cooked on or after this entry's day. */
  cooked: boolean;
  /** Who planned it ("Darko", "you"), shown in a shared household; null to hide. */
  addedBy?: string | null;
  onClose: () => void;
}

/** Change servings, move to another day or slot, or remove a plan entry. Mount only while open. */
export function EntryActionsSheet({
  entry,
  dish,
  slots,
  onSave,
  onRemove,
  onMarkCooked,
  cooked,
  addedBy = null,
  onClose,
}: EntryActionsSheetProps) {
  const id = useId();
  const [servings, setServings] = useState(entry.servingsOverride?.toString() ?? '');
  const [date, setDate] = useState(entry.date);
  const [slot, setSlot] = useState(entry.slot);

  const subtitle = `${formatDayShort(entry.date)} · ${entry.slot}${addedBy ? ` · Added by ${addedBy}` : ''}`;

  if (!dish) {
    return (
      <Sheet
        open
        title="Deleted dish"
        subtitle={subtitle}
        onClose={onClose}
        footer={
          <button type="button" onClick={onRemove} className={`${dangerButton} w-full`}>
            Remove from plan
          </button>
        }
      >
        <p className="px-4 py-4 text-stone-600">
          The dish planned here has been deleted. Remove the entry to clean up your plan.
        </p>
      </Sheet>
    );
  }

  const trimmed = servings.trim();
  const servingsNumber = Number(trimmed);
  const servingsValid = trimmed === '' || (Number.isInteger(servingsNumber) && servingsNumber >= 1);
  const dateValid = isIsoDate(date);
  // Entering the dish's own default is stored as "no override".
  const override = trimmed === '' || servingsNumber === dish.servings ? null : servingsNumber;

  const patch: EntryPatch = {};
  if (override !== entry.servingsOverride) patch.servingsOverride = override;
  if (date !== entry.date) patch.date = date;
  if (slot !== entry.slot) patch.slot = slot;
  const changed = Object.keys(patch).length > 0;

  return (
    <Sheet
      open
      title={dish.title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <div className="flex gap-3">
          <button type="button" onClick={onRemove} className={`${dangerButton} flex-1`}>
            Remove
          </button>
          <button
            type="button"
            onClick={() => onSave(patch)}
            disabled={!changed || !servingsValid || !dateValid}
            className={`${primaryButton} flex-1`}
          >
            Save
          </button>
        </div>
      }
    >
      <div className="space-y-6 px-4 py-4">
        {cooked ? (
          <p className="flex min-h-11 items-center gap-2 rounded-lg bg-green-50 px-3 text-sm font-medium text-green-800">
            ✓ Marked as cooked
          </p>
        ) : (
          <button type="button" onClick={onMarkCooked} className={`${secondaryButton} w-full`}>
            Mark as cooked
          </button>
        )}

        <div>
          <label
            htmlFor={`${id}-servings`}
            className="mb-1 block text-sm font-medium text-stone-700"
          >
            Servings
          </label>
          <div className="flex items-center gap-3">
            <input
              id={`${id}-servings`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder={String(dish.servings)}
              value={servings}
              onChange={(e) => setServings(e.target.value)}
              aria-invalid={!servingsValid}
              aria-describedby={`${id}-servings-help`}
              className={`block min-h-11 w-24 rounded-lg border bg-white px-3 text-base focus:ring-1 focus:outline-none ${
                servingsValid
                  ? 'border-stone-300 focus:border-green-700 focus:ring-green-700'
                  : 'border-red-700 focus:ring-red-700'
              }`}
            />
            {trimmed !== '' && (
              <button
                type="button"
                onClick={() => setServings('')}
                className="text-sm font-medium text-green-700 underline underline-offset-2"
              >
                Use default
              </button>
            )}
          </div>
          <p
            id={`${id}-servings-help`}
            className={`mt-1 text-sm ${servingsValid ? 'text-stone-500' : 'text-red-700'}`}
          >
            {servingsValid
              ? `Dish default: ${dish.servings}. Leave empty to use it.`
              : 'Servings must be a whole number of at least 1.'}
          </p>
        </div>

        <fieldset>
          <legend className="mb-2 font-medium text-stone-800">Move to</legend>
          <PlanTargetFields
            date={date}
            slot={slot}
            slots={slots}
            onDateChange={setDate}
            onSlotChange={setSlot}
          />
          {!dateValid && <p className="mt-1 text-sm text-red-700">Choose a day.</p>}
        </fieldset>

        <Link
          to={`/dishes/${dish.id}`}
          className="inline-block text-sm font-medium text-green-700 underline underline-offset-2"
        >
          Open dish
        </Link>
      </div>
    </Sheet>
  );
}
