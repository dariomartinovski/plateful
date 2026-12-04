import type { Day } from 'date-fns';

import { DEFAULT_SETTINGS, type DefaultRange, type Settings } from '../../types';

const RANGES: DefaultRange[] = ['tomorrow', 'next2days', 'thisWeek'];

/**
 * Settings as stored may be missing (no document yet), partial or from an
 * older version. Fill every field that is absent or invalid with its default.
 */
export function normalizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const slots = Array.isArray(r.slots)
    ? r.slots.filter((s): s is string => typeof s === 'string' && s.trim() !== '')
    : [];
  return {
    weekStart:
      typeof r.weekStart === 'number' &&
      Number.isInteger(r.weekStart) &&
      r.weekStart >= 0 &&
      r.weekStart <= 6
        ? (r.weekStart as Day)
        : DEFAULT_SETTINGS.weekStart,
    slots: slots.length > 0 ? slots : [...DEFAULT_SETTINGS.slots],
    defaultRange: RANGES.includes(r.defaultRange as DefaultRange)
      ? (r.defaultRange as DefaultRange)
      : DEFAULT_SETTINGS.defaultRange,
    showBreakdown:
      typeof r.showBreakdown === 'boolean' ? r.showBreakdown : DEFAULT_SETTINGS.showBreakdown,
    showStaples: typeof r.showStaples === 'boolean' ? r.showStaples : DEFAULT_SETTINGS.showStaples,
  };
}
