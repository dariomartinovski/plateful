import { describe, expect, it } from 'vitest';

import { mergeSettingsData, splitSettingsPatch } from './settingsSplit';

describe('splitSettingsPatch', () => {
  it('sends shared keys to the household and display keys to the person', () => {
    expect(
      splitSettingsPatch({
        weekStart: 0,
        slots: ['Lunch'],
        defaultRange: 'thisWeek',
        showBreakdown: true,
        showStaples: false,
      }),
    ).toEqual({
      household: { weekStart: 0, slots: ['Lunch'], defaultRange: 'thisWeek' },
      personal: { showBreakdown: true, showStaples: false },
    });
  });
  it('returns null for a side with nothing to save', () => {
    expect(splitSettingsPatch({ showStaples: true })).toEqual({
      household: null,
      personal: { showStaples: true },
    });
    expect(splitSettingsPatch({ weekStart: 1 })).toEqual({
      household: { weekStart: 1 },
      personal: null,
    });
  });
});

describe('mergeSettingsData', () => {
  it('takes each key only from the document it belongs to', () => {
    expect(
      mergeSettingsData(
        { weekStart: 0, slots: ['A'], showBreakdown: true },
        { showBreakdown: false, showStaples: true, weekStart: 3 },
      ),
    ).toEqual({ weekStart: 0, slots: ['A'], showBreakdown: false, showStaples: true });
  });
  it('copes with missing documents', () => {
    expect(mergeSettingsData(undefined, undefined)).toEqual({});
  });
});
