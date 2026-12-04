import { describe, expect, it } from 'vitest';

import { formatAmount, normalizeUnit, roundAmount, scaleAmount, sumByUnit } from './units';

describe('scaleAmount', () => {
  it('scales linearly by planned / base servings', () => {
    expect(scaleAmount(200, 4, 2)).toBe(400);
    expect(scaleAmount(3, 1, 2)).toBe(1.5);
    expect(scaleAmount(100, 3, 3)).toBe(100);
  });

  it('leaves the amount unchanged when the base is not a positive number', () => {
    expect(scaleAmount(200, 4, 0)).toBe(200);
    expect(scaleAmount(200, 4, Number.NaN)).toBe(200);
  });
});

describe('normalizeUnit', () => {
  it('trims and lower-cases', () => {
    expect(normalizeUnit('  G ')).toBe('g');
    expect(normalizeUnit('Cup')).toBe('cup');
  });

  it('treats empty, blank, null and undefined as no unit', () => {
    expect(normalizeUnit('')).toBeNull();
    expect(normalizeUnit('   ')).toBeNull();
    expect(normalizeUnit(null)).toBeNull();
    expect(normalizeUnit(undefined)).toBeNull();
  });
});

describe('sumByUnit', () => {
  it('sums identical units, comparing case-insensitively and trimmed', () => {
    expect(
      sumByUnit([
        { amount: 200, unit: 'g' },
        { amount: 50, unit: ' G' },
      ]),
    ).toEqual([{ amount: 250, unit: 'g' }]);
  });

  it('keeps different units as separate groups, in first-seen order, without converting', () => {
    expect(
      sumByUnit([
        { amount: 200, unit: 'ml' },
        { amount: 1, unit: 'cup' },
        { amount: 100, unit: 'ml' },
        { amount: 1, unit: 'l' },
      ]),
    ).toEqual([
      { amount: 300, unit: 'ml' },
      { amount: 1, unit: 'cup' },
      { amount: 1, unit: 'l' },
    ]);
  });

  it('groups amounts without a unit together', () => {
    expect(
      sumByUnit([
        { amount: 2, unit: null },
        { amount: 1, unit: '' },
        { amount: 3, unit: 'pcs' },
      ]),
    ).toEqual([
      { amount: 3, unit: null },
      { amount: 3, unit: 'pcs' },
    ]);
  });

  it('avoids floating point noise', () => {
    expect(
      sumByUnit([
        { amount: 0.1, unit: 'kg' },
        { amount: 0.2, unit: 'kg' },
      ]),
    ).toEqual([{ amount: 0.3, unit: 'kg' }]);
  });

  it('returns an empty list for no parts', () => {
    expect(sumByUnit([])).toEqual([]);
  });
});

describe('roundAmount', () => {
  it('rounds to at most 2 decimals', () => {
    expect(roundAmount(1 / 3)).toBe(0.33);
    expect(roundAmount(2.005)).toBe(2.01);
    expect(roundAmount(-0.001)).toBe(0);
  });
});

describe('formatAmount', () => {
  it('formats with at most 2 decimals and no trailing zeros', () => {
    expect(formatAmount(2, null)).toBe('2');
    expect(formatAmount(1.5, null)).toBe('1.5');
    expect(formatAmount(0.25, null)).toBe('0.25');
    expect(formatAmount(1 / 3, null)).toBe('0.33');
    expect(formatAmount(2.0001, null)).toBe('2');
  });

  it('adds the unit after a space', () => {
    expect(formatAmount(200, 'g')).toBe('200 g');
    expect(formatAmount(3, 'pcs')).toBe('3 pcs');
    expect(formatAmount(1.5, 'cup')).toBe('1.5 cup');
  });

  it('shows a blank unit as no unit', () => {
    expect(formatAmount(3, '  ')).toBe('3');
  });
});
