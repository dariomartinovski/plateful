import { useRef } from 'react';

import { iconButton } from '../../app/ui/buttons';
import { addDays, formatDayLong, formatDayOfMonth, formatWeekdayShort } from '../../lib/dates';
import type { IsoDate } from '../../types';
import { entryCardClass } from './entryCardClass';
import { PlanEntryContent } from './PlanEntryCard';
import { cellKey } from './plannerModel';
import type { PlannerViewProps } from './viewTypes';
import { ChevronIcon, PlusIcon } from './icons';

/** Phones and tablets: a week strip plus one day at a time, slots listed vertically. */
export function DayView(props: PlannerViewProps) {
  const { days, selected, todayIso, slots, groups, dishesById, onSelectDate, onAdd, onOpenEntry } =
    props;
  const touch = useRef<{ x: number; y: number } | null>(null);

  // Horizontal swipe changes the day; vertical movement is left to scrolling.
  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    touch.current = t ? { x: t.clientX, y: t.clientY } : null;
  }
  function onTouchEnd(e: React.TouchEvent) {
    const start = touch.current;
    const t = e.changedTouches[0];
    touch.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5)
      onSelectDate(addDays(selected, dx < 0 ? 1 : -1));
  }

  const hasEntries = (day: IsoDate) =>
    slots.some((s) => (groups.get(cellKey(day, s))?.length ?? 0) > 0);

  return (
    <div className="px-4 py-4">
      <div
        role="group"
        aria-label="Days of this week"
        className="grid grid-cols-7 gap-0.5 min-[400px]:gap-1"
      >
        {days.map((day) => {
          const isSelected = day === selected;
          const isToday = day === todayIso;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDate(day)}
              aria-pressed={isSelected}
              aria-label={`${formatDayLong(day)}${isToday ? ' (today)' : ''}`}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl text-sm transition focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
                isSelected
                  ? 'text-on-accent bg-green-700'
                  : isToday
                    ? 'bg-green-50 text-green-800 ring-1 ring-green-700'
                    : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <span className="text-xs">{formatWeekdayShort(day)}</span>
              <span className="font-semibold">{formatDayOfMonth(day)}</span>
              <span
                aria-hidden="true"
                className={`mt-0.5 size-1.5 rounded-full ${
                  hasEntries(day) ? (isSelected ? 'bg-white' : 'bg-green-700') : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>

      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="mt-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSelectDate(addDays(selected, -1))}
            aria-label="Previous day"
            title="Previous day"
            className={iconButton}
          >
            <ChevronIcon direction="left" />
          </button>
          <h2 className="min-w-0 flex-1 text-center text-lg font-semibold" aria-live="polite">
            {formatDayLong(selected)}
            {selected === todayIso && (
              <span className="ml-2 rounded-full bg-green-50 px-2 py-0.5 align-middle text-xs font-medium text-green-800">
                Today
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={() => onSelectDate(addDays(selected, 1))}
            aria-label="Next day"
            title="Next day"
            className={iconButton}
          >
            <ChevronIcon direction="right" />
          </button>
        </div>

        <div className="mt-3 space-y-5">
          {slots.map((slot) => {
            const entries = groups.get(cellKey(selected, slot)) ?? [];
            return (
              <section key={slot} aria-label={slot}>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-semibold text-stone-800">{slot}</h3>
                  {entries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onAdd(selected, slot)}
                      aria-label={`Add dish to ${slot}`}
                      title={`Add dish to ${slot}`}
                      className={iconButton}
                    >
                      <PlusIcon />
                    </button>
                  )}
                </div>
                {entries.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onAdd(selected, slot)}
                    aria-label={`Add dish to ${slot}`}
                    className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-stone-500 hover:bg-white focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none"
                  >
                    <PlusIcon />
                    Add dish
                  </button>
                ) : (
                  <ul className="space-y-2">
                    {entries.map((entry) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          onClick={() => onOpenEntry(entry)}
                          className={`${entryCardClass(!dishesById.has(entry.dishId))} min-h-12`}
                        >
                          <PlanEntryContent entry={entry} dish={dishesById.get(entry.dishId)} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
