import type { Dish, IsoDate, PlanEntry } from '../../types';

/** Props shared by the phone day view and the desktop week grid. */
export interface PlannerViewProps {
  days: IsoDate[];
  selected: IsoDate;
  todayIso: IsoDate;
  slots: string[];
  /** Entries by cellKey(date, slot). */
  groups: ReadonlyMap<string, PlanEntry[]>;
  dishesById: ReadonlyMap<string, Dish>;
  onSelectDate: (date: IsoDate) => void;
  onAdd: (date: IsoDate, slot: string) => void;
  onOpenEntry: (entry: PlanEntry) => void;
}
