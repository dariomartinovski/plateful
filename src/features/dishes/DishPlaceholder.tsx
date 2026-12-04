const PALETTE = [
  'bg-green-100 text-green-800',
  'bg-amber-100 text-amber-800',
  'bg-sky-100 text-sky-800',
  'bg-rose-100 text-rose-800',
  'bg-violet-100 text-violet-800',
  'bg-teal-100 text-teal-800',
  'bg-orange-100 text-orange-800',
];

function colorFor(title: string) {
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

/** Stand-in for a dish photo: a colored block with the title's first letter. */
export function DishPlaceholder({ title, className = '' }: { title: string; className?: string }) {
  const letter = title.trim().charAt(0).toLocaleUpperCase() || '?';
  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center font-bold select-none ${colorFor(title)} ${className}`}
    >
      {letter}
    </div>
  );
}
