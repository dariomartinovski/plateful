import type { Dish, IsoDate, PlanEntry } from '../../types';

export const cellKey = (date: IsoDate, slot: string) => `${date}\u0000${slot}`;

/** Entries grouped by day and slot, each group sorted by dish title for a stable order. */
export function groupEntries(
  entries: readonly PlanEntry[],
  dishesById: ReadonlyMap<string, Dish>,
): Map<string, PlanEntry[]> {
  const groups = new Map<string, PlanEntry[]>();
  for (const entry of entries) {
    const key = cellKey(entry.date, entry.slot);
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  }
  const title = (e: PlanEntry) => dishesById.get(e.dishId)?.title ?? '￿';
  for (const list of groups.values())
    list.sort((a, b) => title(a).localeCompare(title(b)) || a.id.localeCompare(b.id));
  return groups;
}

/**
 * The slot rows to show: the configured slots, plus any slot name used by an
 * entry that is no longer configured (so those entries never disappear).
 */
export function visibleSlots(
  configured: readonly string[],
  entries: readonly PlanEntry[],
): string[] {
  const extra = [...new Set(entries.map((e) => e.slot))].filter((s) => !configured.includes(s));
  return [...configured, ...extra];
}

/** A sensible slot for a dish: the first slot named like one of its categories, else the first slot. */
export function suggestedSlot(dish: Pick<Dish, 'categories'>, slots: readonly string[]): string {
  const cats = dish.categories.map((c) => c.toLowerCase());
  return slots.find((s) => cats.includes(s.toLowerCase())) ?? slots[0] ?? '';
}
