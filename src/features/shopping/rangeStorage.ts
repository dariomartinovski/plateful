import { isIsoDate } from '../../lib/dates';
import type { RangeChoice } from '../../lib/ranges';

/*
 * The last chosen shopping range is remembered per device in localStorage
 * (it is a view preference, not data worth syncing).
 */

const key = (uid: string) => `plateful:shopping-range:${uid}`;

export function loadRangeChoice(uid: string): RangeChoice | null {
  try {
    const raw = JSON.parse(localStorage.getItem(key(uid)) ?? 'null') as Partial<{
      preset: string;
      start: string;
      end: string;
    }> | null;
    if (!raw) return null;
    if (raw.preset === 'tomorrow' || raw.preset === 'next2days' || raw.preset === 'thisWeek')
      return { preset: raw.preset };
    if (raw.preset === 'custom')
      return {
        preset: 'custom',
        start: raw.start && isIsoDate(raw.start) ? raw.start : '',
        end: raw.end && isIsoDate(raw.end) ? raw.end : '',
      };
  } catch {
    // Corrupt or unavailable storage: fall back to the settings default.
  }
  return null;
}

export function saveRangeChoice(uid: string, choice: RangeChoice) {
  try {
    localStorage.setItem(key(uid), JSON.stringify(choice));
  } catch {
    // Private mode or full storage: the choice just won't be remembered.
  }
}
