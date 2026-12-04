import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useState } from 'react';

import {
  formatDayLong,
  formatDayOfMonth,
  formatDayShort,
  formatWeekdayShort,
} from '../../lib/dates';
import { filterDishes, DEFAULT_DISH_FILTERS } from '../../lib/dishFilters';
import type { Dish, Ingredient, IsoDate, PlanEntry } from '../../types';
import {
  announcements,
  collisionDetection,
  keyboardCodes,
  screenReaderInstructions,
  slotKeyboardCoordinates,
  type DragData,
  type DropData,
} from './dnd';
import { GripIcon, PlusIcon } from './icons';
import { entryCardClass } from './entryCardClass';
import { PlanEntryContent } from './PlanEntryCard';
import { cellKey } from './plannerModel';
import type { PlannerViewProps } from './viewTypes';

interface WeekGridProps extends PlannerViewProps {
  dishes: readonly Dish[];
  ingredients: readonly Pick<Ingredient, 'id' | 'name'>[];
  showPanel: boolean;
  onDropDish: (dish: Dish, date: IsoDate, slot: string) => void;
  onMoveEntry: (entry: PlanEntry, date: IsoDate, slot: string) => void;
}

/**
 * Wide screens: days as columns, slots as rows, plus a dish panel to drag
 * from. Drag and drop is an enhancement: it uses the mouse and keyboard
 * sensors only, so touch input keeps scrolling and tapping normally.
 */
export function WeekGrid(props: WeekGridProps) {
  const { days, todayIso, slots, groups, dishesById, showPanel, onDropDish, onMoveEntry } = props;
  const [active, setActive] = useState<DragData | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { keyboardCodes, coordinateGetter: slotKeyboardCoordinates }),
  );

  function handleDragStart(e: DragStartEvent) {
    setActive((e.active.data.current as DragData | undefined) ?? null);
  }

  function handleDragEnd(e: DragEndEvent) {
    setActive(null);
    const drag = e.active.data.current as DragData | undefined;
    const drop = e.over?.data.current as DropData | undefined;
    if (!drag || !drop) return;
    if (drag.type === 'dish') onDropDish(drag.dish, drop.date, drop.slot);
    else if (drag.entry.date !== drop.date || drag.entry.slot !== drop.slot)
      onMoveEntry(drag.entry, drop.date, drop.slot);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActive(null)}
      accessibility={{ announcements, screenReaderInstructions }}
    >
      <div className="flex items-start gap-6 px-8 py-6">
        {showPanel && <DishPanel dishes={props.dishes} ingredients={props.ingredients} />}

        <div className="min-w-0 flex-1 overflow-x-auto">
          <div
            role="table"
            aria-label="Week plan"
            className="grid min-w-[44rem] gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200"
            style={{ gridTemplateColumns: '5.5rem repeat(7, minmax(0, 1fr))' }}
          >
            <div role="row" className="contents">
              <div role="columnheader" className="bg-stone-50" />
              {days.map((day) => {
                const isToday = day === todayIso;
                return (
                  <div
                    key={day}
                    role="columnheader"
                    aria-label={`${formatDayLong(day)}${isToday ? ' (today)' : ''}`}
                    className={`px-2 py-2 text-center ${isToday ? 'bg-green-50' : 'bg-stone-50'}`}
                  >
                    <div
                      className={`text-xs ${isToday ? 'font-semibold text-green-800' : 'text-stone-500'}`}
                    >
                      {formatWeekdayShort(day)}
                    </div>
                    <div
                      className={`mx-auto mt-0.5 flex size-8 items-center justify-center rounded-full text-lg font-semibold ${
                        isToday ? 'text-on-accent bg-green-700' : 'text-stone-800'
                      }`}
                    >
                      {formatDayOfMonth(day)}
                    </div>
                  </div>
                );
              })}
            </div>

            {slots.map((slot) => (
              <div key={slot} role="row" className="contents">
                <div
                  role="rowheader"
                  className="bg-stone-50 px-3 py-3 text-sm font-semibold text-stone-700"
                >
                  {slot}
                </div>
                {days.map((day) => (
                  <SlotCell
                    key={day}
                    date={day}
                    slot={slot}
                    isToday={day === todayIso}
                    entries={groups.get(cellKey(day, slot)) ?? []}
                    dishesById={dishesById}
                    onAdd={props.onAdd}
                    onOpenEntry={props.onOpenEntry}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {active && (
          <div className="w-44 rotate-2 rounded-lg border border-green-700 bg-white px-3 py-2 text-sm font-medium shadow-lg">
            {active.type === 'dish' ? active.dish.title : active.title}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

interface SlotCellProps {
  date: IsoDate;
  slot: string;
  isToday: boolean;
  entries: PlanEntry[];
  dishesById: ReadonlyMap<string, Dish>;
  onAdd: (date: IsoDate, slot: string) => void;
  onOpenEntry: (entry: PlanEntry) => void;
}

function SlotCell({ date, slot, isToday, entries, dishesById, onAdd, onOpenEntry }: SlotCellProps) {
  const drop: DropData = { date, slot };
  const { setNodeRef, isOver } = useDroppable({ id: `cell:${cellKey(date, slot)}`, data: drop });
  const label = `Add dish to ${slot}, ${formatDayShort(date)}`;

  return (
    <div
      ref={setNodeRef}
      role="cell"
      className={`group flex min-h-24 flex-col gap-1.5 p-1.5 transition-colors ${
        isOver
          ? 'bg-green-100 ring-2 ring-green-700 ring-inset'
          : isToday
            ? 'bg-green-50/60'
            : 'bg-white'
      }`}
    >
      {entries.map((entry) => (
        <DraggableEntry
          key={entry.id}
          entry={entry}
          dish={dishesById.get(entry.dishId)}
          onOpen={() => onOpenEntry(entry)}
        />
      ))}
      {entries.length === 0 ? (
        <button
          type="button"
          onClick={() => onAdd(date, slot)}
          aria-label={label}
          title={label}
          className="flex flex-1 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-50 hover:text-stone-700 focus-visible:text-stone-700 focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none"
        >
          <PlusIcon />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onAdd(date, slot)}
          aria-label={label}
          title={label}
          className="flex h-7 items-center justify-center rounded-md text-stone-500 opacity-0 group-hover:opacity-100 hover:bg-stone-50 hover:text-stone-600 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none"
        >
          <PlusIcon />
        </button>
      )}
    </div>
  );
}

function DraggableEntry({
  entry,
  dish,
  onOpen,
}: {
  entry: PlanEntry;
  dish: Dish | undefined;
  onOpen: () => void;
}) {
  const data: DragData = { type: 'entry', entry, title: dish?.title ?? 'Deleted dish' };
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: `entry:${entry.id}`,
    data,
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      onKeyDown={(e) => {
        // Enter opens the entry, unless it is finishing a keyboard drag.
        if (e.key === 'Enter' && !isDragging) {
          e.preventDefault();
          onOpen();
          return;
        }
        listeners?.onKeyDown?.(e);
      }}
      aria-label={data.title}
      className={`${entryCardClass(!dish, true)} cursor-grab active:cursor-grabbing ${isDragging ? 'opacity-40' : ''}`}
    >
      <PlanEntryContent entry={entry} dish={dish} />
    </div>
  );
}

function DishPanel({
  dishes,
  ingredients,
}: {
  dishes: readonly Dish[];
  ingredients: readonly Pick<Ingredient, 'id' | 'name'>[];
}) {
  const [search, setSearch] = useState('');
  const visible = filterDishes(dishes, ingredients, { ...DEFAULT_DISH_FILTERS, search });

  return (
    <aside
      aria-label="Dishes to drag"
      className="sticky top-36 flex max-h-[calc(100dvh-10rem)] w-52 shrink-0 flex-col rounded-xl border border-stone-200 bg-white xl:w-60"
    >
      <div className="border-b border-stone-200 p-3">
        <input
          type="search"
          aria-label="Search dishes to drag"
          placeholder="Search dishes…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="block min-h-11 w-full rounded-lg border border-stone-300 px-3 text-sm focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
        />
        <p className="mt-2 text-xs text-stone-500">Drag a dish onto a meal slot.</p>
      </div>
      {dishes.length === 0 ? (
        <p className="p-3 text-sm text-stone-500">No dishes yet.</p>
      ) : visible.length === 0 ? (
        <p className="p-3 text-sm text-stone-500">No dishes match.</p>
      ) : (
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
          {visible.map((dish) => (
            <li key={dish.id}>
              <DraggableDish dish={dish} />
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

function DraggableDish({ dish }: { dish: Dish }) {
  const data: DragData = { type: 'dish', dish };
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: `dish:${dish.id}`,
    data,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-label={dish.title}
      className={`flex cursor-grab items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none active:cursor-grabbing ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <span className="text-stone-400">
        <GripIcon />
      </span>
      <span className="min-w-0 flex-1 truncate">{dish.title}</span>
    </div>
  );
}
