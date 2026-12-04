import type { Day } from 'date-fns';

export type DefaultRange = 'tomorrow' | 'next2days' | 'thisWeek';

/** users/{uid}/settings/main */
export interface Settings {
  /** First day of the week: 0 = Sunday, 1 = Monday, ... */
  weekStart: Day;
  slots: string[];
  defaultRange: DefaultRange;
  /** Whether the shopping list breakdown is expanded by default. */
  showBreakdown: boolean;
  /** Whether the shopping list shows staples by default. */
  showStaples: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  weekStart: 1,
  slots: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
  defaultRange: 'tomorrow',
  showBreakdown: false,
  showStaples: false,
};
