import type { Dish, PlanEntry } from '../../types';
import { CategoryChips } from '../dishes/CategoryChips';
import { OwnerLabel } from '../dishes/OwnerLabel';

interface PlanEntryCardProps {
  entry: PlanEntry;
  /** Undefined when the dish was deleted. */
  dish: Dish | undefined;
}

/** What an entry shows: title, category chips when there is room, and a servings badge. */
export function PlanEntryContent({ entry, dish }: PlanEntryCardProps) {
  if (!dish) {
    return <span className="text-sm text-stone-500 italic">Deleted dish</span>;
  }
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="flex items-start gap-2">
        <span className="min-w-0 flex-1 text-sm leading-snug font-medium break-words hyphens-auto">
          {dish.title}
        </span>
        {entry.servingsOverride !== null && (
          <span
            className="shrink-0 rounded bg-amber-50 px-1.5 text-xs font-medium text-amber-800"
            title={`${entry.servingsOverride} servings`}
          >
            ×{entry.servingsOverride}
          </span>
        )}
      </span>
      {dish.categories.length > 0 && (
        // Chips only when the card is wide enough (container query on the card).
        <span className="hidden @[11rem]:block">
          <CategoryChips categories={dish.categories} inline small />
        </span>
      )}
      <OwnerLabel dish={dish} className="self-end text-[0.6875rem] leading-none" />
    </span>
  );
}
