interface OwnerFilterProps {
  owners: readonly { uid: string; name: string }[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  myUid: string | null;
  className?: string;
}

/** Toggle chips for filtering dishes by owner (multi-select). Hidden with fewer than two owners. */
export function OwnerFilter({
  owners,
  selected,
  onChange,
  myUid,
  className = '',
}: OwnerFilterProps) {
  if (owners.length < 2) return null;
  const toggle = (uid: string) =>
    onChange(selected.includes(uid) ? selected.filter((x) => x !== uid) : [...selected, uid]);

  return (
    <div
      role="group"
      aria-label="Filter by owner"
      className={`flex gap-2 overflow-x-auto pb-1 ${className}`}
    >
      {owners.map((o) => {
        const on = selected.includes(o.uid);
        return (
          <button
            key={o.uid}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(o.uid)}
            className={`min-h-11 shrink-0 rounded-full border px-3 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
              on
                ? 'text-on-accent border-green-700 bg-green-700'
                : 'border-dashed border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
            }`}
          >
            {o.uid === myUid ? 'My dishes' : o.name}
          </button>
        );
      })}
    </div>
  );
}
