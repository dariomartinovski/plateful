import { useState } from 'react';

import { primaryButton, secondaryButton } from '../../app/ui/buttons';
import { Sheet } from '../../app/ui/Sheet';
import { planMerge, type DishLinesUpdate } from '../../lib/ingredients';
import type { Dish, Ingredient } from '../../types';

interface MergeSheetProps {
  source: Ingredient;
  /** Pre-selected target, e.g. from a duplicate suggestion. */
  initialTargetId?: string;
  ingredients: readonly Ingredient[];
  dishes: readonly Dish[];
  busy?: boolean;
  onMerge: (target: Ingredient, updates: DishLinesUpdate[]) => void;
  onClose: () => void;
}

/**
 * Merge one ingredient into another: pick the target, see which dishes change,
 * confirm. Nothing is written until Merge is pressed.
 */
export function MergeSheet({
  source,
  initialTargetId,
  ingredients,
  dishes,
  busy = false,
  onMerge,
  onClose,
}: MergeSheetProps) {
  const [targetId, setTargetId] = useState(initialTargetId ?? '');
  const targets = ingredients
    .filter((i) => i.id !== source.id)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  const target = targets.find((i) => i.id === targetId);
  const { updates } = target ? planMerge(source.id, target.id, dishes) : { updates: [] };
  const n = updates.length;

  return (
    <Sheet
      open
      title={`Merge “${source.name}”`}
      subtitle="Every dish that uses it will use the other ingredient instead."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!target || busy}
            onClick={() => target && onMerge(target, updates)}
            className={primaryButton}
          >
            {target ? `Merge into ${target.name}` : 'Merge'}
          </button>
        </div>
      }
    >
      <div className="space-y-4 px-4 py-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">Merge into</span>
          <select
            data-autofocus
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
          >
            <option value="">Choose an ingredient…</option>
            {targets.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>

        {target && (
          <div aria-live="polite" className="space-y-2">
            <p className="font-medium">
              {n === 0
                ? 'No dishes use it, so nothing else changes.'
                : `${n} ${n === 1 ? 'dish' : 'dishes'} will be updated`}
            </p>
            {n > 0 && (
              <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200 text-sm">
                {updates.map((u) => (
                  <li key={u.dishId} className="px-3 py-2">
                    {u.title}
                    {u.hasDuplicate && (
                      <span className="block text-amber-800">
                        Will list {target.name} twice. Both lines are kept; tidy it up afterwards.
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm text-stone-600">
              “{source.name}” will then be deleted. This cannot be undone.
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
