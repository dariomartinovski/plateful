/*
 * Editing the meal slots (Breakfast, Lunch, …). Pure functions.
 */

/** One row in the slot editor. `original` is the saved name it started from (null if new). */
export interface SlotDraft {
  key: string;
  name: string;
  original: string | null;
}

export interface SlotValidation {
  /** Error for the list as a whole. */
  list: string | null;
  /** Errors per row, by key. */
  byKey: Record<string, string>;
}

export function validateSlots(drafts: readonly SlotDraft[]): SlotValidation {
  const byKey: Record<string, string> = {};
  const seen = new Set<string>();
  for (const d of drafts) {
    const name = d.name.trim().toLowerCase();
    if (!name) byKey[d.key] = 'Give the meal a name.';
    else if (seen.has(name)) byKey[d.key] = 'This meal already exists.';
    seen.add(name);
  }
  return { list: drafts.length === 0 ? 'Keep at least one meal.' : null, byKey };
}

export interface SlotChanges {
  slots: string[];
  renamed: { from: string; to: string }[];
  removed: string[];
}

/** What saving the editor changes compared with the saved slots. */
export function diffSlots(saved: readonly string[], drafts: readonly SlotDraft[]): SlotChanges {
  const slots = drafts.map((d) => d.name.trim());
  const renamed = drafts
    .filter((d) => d.original !== null && d.original !== d.name.trim())
    .map((d) => ({ from: d.original!, to: d.name.trim() }));
  const kept = new Set(drafts.map((d) => d.original).filter((o): o is string => o !== null));
  const removed = saved.filter((s) => !kept.has(s));
  return { slots, renamed, removed };
}
