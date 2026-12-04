interface CategoryFilterProps {
  categories: readonly string[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  /** Extra classes, e.g. negative margins so the chips scroll edge to edge. */
  className?: string;
}

/** Toggle chips for filtering by category (multi-select). Scrolls sideways on phones. */
export function CategoryFilter({
  categories,
  selected,
  onChange,
  className = '',
}: CategoryFilterProps) {
  if (categories.length === 0) return null;
  const toggle = (c: string) =>
    onChange(selected.includes(c) ? selected.filter((x) => x !== c) : [...selected, c]);

  return (
    <div
      role="group"
      aria-label="Filter by category"
      className={`flex gap-2 overflow-x-auto pb-1 ${className}`}
    >
      {categories.map((c) => {
        const on = selected.includes(c);
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(c)}
            className={`min-h-11 shrink-0 rounded-full border px-3 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
              on
                ? 'text-on-accent border-green-700 bg-green-700'
                : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
            }`}
          >
            {c}
          </button>
        );
      })}
    </div>
  );
}
