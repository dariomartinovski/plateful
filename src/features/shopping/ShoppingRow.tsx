import { useId } from 'react';

import { formatItemTotal, formatSource, type ShoppingItem } from '../../lib/shopping';

interface ShoppingRowProps {
  item: ShoppingItem;
  checked: boolean;
  expanded: boolean;
  onCheck: (checked: boolean) => void;
  onToggleExpanded: () => void;
  /** Name each dish's owner in the breakdown (shared households). */
  showOwner?: boolean;
}

/** One ingredient: checkbox, name and total; tapping the text shows where it comes from. */
export function ShoppingRow({
  item,
  checked,
  expanded,
  onCheck,
  onToggleExpanded,
  showOwner = false,
}: ShoppingRowProps) {
  const id = useId();
  return (
    <li
      className={`rounded-xl border bg-white transition ${checked ? 'border-stone-100' : 'border-stone-200'}`}
    >
      <div className="flex items-center gap-1 pr-1">
        <label
          className="flex size-12 shrink-0 cursor-pointer items-center justify-center"
          title={checked ? 'Mark as not bought' : 'Mark as bought'}
        >
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onCheck(e.target.checked)}
            aria-label={`Got ${item.name}`}
            className="size-5 cursor-pointer accent-green-700"
          />
        </label>
        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
          aria-controls={`${id}-breakdown`}
          title={expanded ? 'Hide breakdown' : 'Show breakdown'}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg py-2 text-left focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none"
        >
          <span className={`min-w-0 flex-1 ${checked ? 'text-stone-500' : ''}`}>
            <span className={`font-medium ${checked ? 'line-through' : 'text-stone-900'}`}>
              {item.name}
            </span>
            {item.isStaple && (
              <span className="ml-2 rounded bg-stone-100 px-1.5 py-0.5 align-middle text-xs text-stone-600">
                staple
              </span>
            )}
            <span className={`block text-sm ${checked ? '' : 'text-stone-600'}`}>
              {formatItemTotal(item)}
            </span>
          </span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`size-5 shrink-0 text-stone-500 transition-transform ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>
      {expanded && (
        <ul
          id={`${id}-breakdown`}
          className="space-y-1 border-t border-stone-100 py-2 pr-4 pl-12 text-sm text-stone-600"
        >
          {item.sources.map((source) => (
            <li key={source.entryId}>{formatSource(source, { showOwner })}</li>
          ))}
        </ul>
      )}
    </li>
  );
}
