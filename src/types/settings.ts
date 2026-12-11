import type { Day } from 'date-fns';

export type DefaultRange = 'tomorrow' | 'next2days' | 'thisWeek';

/**
 * The settings the UI uses: household settings (households/{hid}/settings/main:
 * weekStart, slots, defaultRange) merged with personal ones
 * (users/{uid}/settings/personal: showBreakdown, showStaples).
 */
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

/** Shared by everyone in the household. */
export type HouseholdSettings = Pick<Settings, 'weekStart' | 'slots' | 'defaultRange'>;
/** Each person's own display preferences. */
export type PersonalSettings = Pick<Settings, 'showBreakdown' | 'showStaples'>;

export const HOUSEHOLD_SETTING_KEYS = ['weekStart', 'slots', 'defaultRange'] as const;
export const PERSONAL_SETTING_KEYS = ['showBreakdown', 'showStaples'] as const;

export const DEFAULT_SETTINGS: Settings = {
  weekStart: 1,
  slots: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
  defaultRange: 'tomorrow',
  showBreakdown: false,
  showStaples: false,
};
