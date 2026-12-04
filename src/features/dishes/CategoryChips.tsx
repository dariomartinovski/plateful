interface CategoryChipsProps {
  categories: readonly string[];
  /** Render as inline spans, for use inside buttons (a list is not allowed there). */
  inline?: boolean;
  /** Smaller chips for tight spaces. */
  small?: boolean;
}

export function CategoryChips({ categories, inline = false, small = false }: CategoryChipsProps) {
  if (categories.length === 0) return null;
  const chip = `rounded-full bg-green-50 text-green-800 ${small ? 'px-2 text-xs' : 'px-2.5 py-0.5 text-sm'}`;

  if (inline) {
    return (
      <span className="flex flex-wrap gap-1">
        {categories.map((c) => (
          <span key={c} className={chip}>
            {c}
          </span>
        ))}
      </span>
    );
  }
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Categories">
      {categories.map((c) => (
        <li key={c} className={chip}>
          {c}
        </li>
      ))}
    </ul>
  );
}
