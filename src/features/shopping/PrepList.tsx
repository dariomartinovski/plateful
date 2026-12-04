import { Link } from 'react-router';

import { addDays, formatDayShort } from '../../lib/dates';
import type { PrepItem } from '../../lib/prep';
import { formatAmount } from '../../lib/units';
import type { IsoDate } from '../../types';

const startLabel = (date: IsoDate, today: IsoDate) =>
  date === today
    ? 'Start today'
    : date === addDays(today, 1)
      ? 'Start tomorrow'
      : `Start ${formatDayShort(date)}`;

/** Dishes to start ahead, grouped by the day to start them. */
export function PrepList({ items, today }: { items: PrepItem[]; today: IsoDate }) {
  const groups = new Map<IsoDate, PrepItem[]>();
  for (const item of items) groups.set(item.prepDate, [...(groups.get(item.prepDate) ?? []), item]);

  return (
    <div className="space-y-6">
      {[...groups].map(([prepDate, list]) => (
        <section key={prepDate} aria-label={startLabel(prepDate, today)}>
          <h3
            className={`mb-2 font-semibold ${prepDate < today ? 'text-red-700' : 'text-stone-800'}`}
          >
            {startLabel(prepDate, today)}
            {prepDate < today && <span className="ml-2 text-sm font-normal">(already late)</span>}
          </h3>
          <ul className="space-y-3">
            {list.map((item) => (
              <li key={item.entryId} className="rounded-xl border border-stone-200 bg-white p-4">
                <Link
                  to={`/dishes/${item.dishId}`}
                  className="font-semibold text-stone-900 hover:underline"
                >
                  {item.dishTitle}
                </Link>
                <p className="mt-0.5 text-sm text-stone-600">
                  Eaten {formatDayShort(item.date)}, {item.slot} · {item.prepLeadDays}{' '}
                  {item.prepLeadDays === 1 ? 'day' : 'days'} ahead · {item.servings}{' '}
                  {item.servings === 1 ? 'serving' : 'servings'}
                </p>
                {item.lines.length > 0 && (
                  <ul className="mt-3 divide-y divide-stone-100 text-sm">
                    {item.lines.map((line, i) => (
                      <li
                        key={i}
                        className={`flex justify-between gap-4 py-1.5 ${line.isStaple ? 'text-stone-500' : ''}`}
                      >
                        <span>{line.name}</span>
                        <span className="shrink-0 text-stone-600">
                          {line.amount === null ? '' : formatAmount(line.amount, line.unit)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
