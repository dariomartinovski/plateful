import { useRef, useState } from 'react';

import { iconButton, primaryButton, secondaryButton } from '../../app/ui/buttons';
import { ConfirmDialog } from '../../app/ui/ConfirmDialog';
import { diffSlots, validateSlots, type SlotChanges, type SlotDraft } from '../../lib/slots';

interface SlotEditorProps {
  /** The saved slots. Remount the editor (key) when they change. */
  slots: readonly string[];
  /** How many plan entries use each slot name. */
  entryCounts: ReadonlyMap<string, number>;
  onSave: (changes: SlotChanges) => void;
}

const plural = (n: number) => `${n} planned ${n === 1 ? 'meal' : 'meals'}`;

/** Add, rename, remove and reorder meal slots. Changes apply when Save is pressed. */
export function SlotEditor({ slots, entryCounts, onSave }: SlotEditorProps) {
  const [drafts, setDrafts] = useState<SlotDraft[]>(() =>
    slots.map((name, i) => ({ key: `saved-${i}`, name, original: name })),
  );
  const [pending, setPending] = useState<SlotChanges | null>(null);
  const nextKey = useRef(0);

  const validation = validateSlots(drafts);
  const valid = !validation.list && Object.keys(validation.byKey).length === 0;
  const changes = diffSlots(slots, drafts);
  const dirty = changes.slots.join('\n') !== slots.join('\n');

  const update = (key: string, name: string) =>
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, name } : d)));
  const remove = (key: string) => setDrafts((ds) => ds.filter((d) => d.key !== key));
  const move = (index: number, by: -1 | 1) =>
    setDrafts((ds) => {
      const next = [...ds];
      [next[index], next[index + by]] = [next[index + by]!, next[index]!];
      return next;
    });
  function add() {
    nextKey.current += 1;
    setDrafts((ds) => [...ds, { key: `new-${nextKey.current}`, name: '', original: null }]);
  }

  const affectedRenames = changes.renamed.filter((r) => (entryCounts.get(r.from) ?? 0) > 0);
  const affectedRemovals = changes.removed.filter((s) => (entryCounts.get(s) ?? 0) > 0);

  function save() {
    if (!valid || !dirty) return;
    if (affectedRenames.length > 0 || affectedRemovals.length > 0) setPending(changes);
    else onSave(changes);
  }

  return (
    <div className="space-y-3">
      <ol className="space-y-2" aria-label="Meals">
        {drafts.map((d, index) => {
          const error = validation.byKey[d.key];
          const label = d.name.trim() || 'new meal';
          return (
            <li key={d.key}>
              <div className="flex items-center gap-1">
                <input
                  aria-label={`Meal ${index + 1} name`}
                  aria-invalid={Boolean(error)}
                  placeholder="Meal name"
                  value={d.name}
                  onChange={(e) => update(d.key, e.target.value)}
                  className="block min-h-11 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none aria-[invalid=true]:border-red-600"
                />
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${label} up`}
                  title="Move up"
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
                    <path d="m6 15 6-6 6 6" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === drafts.length - 1}
                  aria-label={`Move ${label} down`}
                  title="Move down"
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
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => remove(d.key)}
                  disabled={drafts.length === 1}
                  aria-label={`Remove ${label}`}
                  title={drafts.length === 1 ? 'Keep at least one meal' : 'Remove'}
                  className={iconButton}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    className="size-5"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
            </li>
          );
        })}
      </ol>
      {validation.list && <p className="text-sm text-red-700">{validation.list}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={add} className={secondaryButton}>
          Add meal
        </button>
        {dirty && (
          <>
            <button
              type="button"
              onClick={() =>
                setDrafts(slots.map((name, i) => ({ key: `saved-${i}`, name, original: name })))
              }
              className={secondaryButton}
            >
              Undo changes
            </button>
            <button type="button" onClick={save} disabled={!valid} className={primaryButton}>
              Save meals
            </button>
          </>
        )}
      </div>

      <ConfirmDialog
        open={pending !== null}
        title="Some planned meals use these"
        confirmLabel="Save meals"
        onConfirm={() => {
          if (pending) onSave(pending);
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      >
        <ul className="list-disc space-y-1 pl-5">
          {affectedRenames.map((r) => (
            <li key={r.from}>
              {plural(entryCounts.get(r.from) ?? 0)} in {r.from} will move to {r.to}.
            </li>
          ))}
          {affectedRemovals.map((s) => (
            <li key={s}>
              {s} is removed. Its {plural(entryCounts.get(s) ?? 0)}{' '}
              {entryCounts.get(s) === 1 ? 'stays' : 'stay'} in the plan, shown under “{s}”.
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </div>
  );
}
