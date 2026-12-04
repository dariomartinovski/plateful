import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS } from '../../types';
import { normalizeSettings } from './normalizeSettings';

describe('normalizeSettings', () => {
  it('uses defaults when the document does not exist', () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid stored values', () => {
    expect(
      normalizeSettings({
        weekStart: 0,
        slots: ['Lunch', 'Dinner'],
        defaultRange: 'thisWeek',
        showBreakdown: true,
      }),
    ).toEqual({
      weekStart: 0,
      slots: ['Lunch', 'Dinner'],
      defaultRange: 'thisWeek',
      showBreakdown: true,
      showStaples: false,
    });
  });

  it('keeps a stored "show staples" default', () => {
    expect(normalizeSettings({ showStaples: true }).showStaples).toBe(true);
  });

  it('replaces missing or invalid fields with defaults', () => {
    expect(normalizeSettings({ weekStart: 9, slots: [], defaultRange: 'never' })).toEqual(
      DEFAULT_SETTINGS,
    );
    expect(normalizeSettings({ slots: ['  ', 'Dinner', 3] }).slots).toEqual(['Dinner']);
  });
});
