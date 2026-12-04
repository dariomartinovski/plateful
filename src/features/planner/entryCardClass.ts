/**
 * Card styling for a plan entry; a dashed grey card for a deleted dish.
 * `compact` (week grid columns) uses less padding so short words don't break.
 */
export const entryCardClass = (deleted: boolean, compact = false) =>
  `@container block w-full rounded-lg border ${compact ? 'px-1.5' : 'px-3'} py-2 text-left transition focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
    deleted
      ? 'border-dashed border-stone-300 bg-stone-50 hover:bg-stone-100'
      : 'border-stone-200 bg-white shadow-sm hover:border-stone-300 hover:shadow'
  }`;
