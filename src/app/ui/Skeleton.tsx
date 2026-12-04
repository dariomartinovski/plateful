/** Grey placeholder blocks shown while a screen loads. Hidden from screen readers; a status says "Loading". */

const block = 'animate-pulse rounded-md bg-stone-200';

function Loading({ label }: { label: string }) {
  return <span className="sr-only">{label}</span>;
}

/** Rows like a list of items (ingredients, shopping rows). */
export function ListSkeleton({ rows = 6, label = 'Loading…' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-busy="true">
      <Loading label={label} />
      <ul
        aria-hidden="true"
        className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white"
      >
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="flex min-h-14 items-center gap-3 px-4 py-3">
            <span className={`${block} size-6 rounded-full`} />
            <span className={`${block} h-4`} style={{ width: `${40 + ((i * 37) % 45)}%` }} />
            <span className={`${block} ml-auto h-4 w-12`} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Cards in the dishes grid. */
export function CardGridSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div role="status" aria-busy="true">
      <Loading label="Loading dishes…" />
      <ul
        aria-hidden="true"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        {Array.from({ length: cards }, (_, i) => (
          <li key={i} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
            <div className={`${block} h-24 rounded-none sm:h-32`} />
            <div className="space-y-2 p-4">
              <div className={`${block} h-5 w-2/3`} />
              <div className={`${block} h-4 w-1/2`} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A page of text blocks (dish detail, settings, forms). */
export function PageSkeleton({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" className="space-y-4 px-4 py-6 md:px-8">
      <Loading label={label} />
      <div aria-hidden="true" className="space-y-4">
        <div className={`${block} h-40 rounded-2xl sm:h-56`} />
        <div className={`${block} h-6 w-1/2`} />
        <div className={`${block} h-4 w-3/4`} />
        <div className={`${block} h-4 w-2/3`} />
      </div>
    </div>
  );
}

/** Round spinner, e.g. while the app shell or a lazy screen loads. */
export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex justify-center py-16">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        className="size-8 animate-spin text-green-700"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 1 1-6.2-8.6" />
      </svg>
      <span className="sr-only">{label}</span>
    </div>
  );
}
