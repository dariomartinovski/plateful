import { describe, expect, it } from 'vitest';

import { diffSlots, validateSlots, type SlotDraft } from './slots';

const draft = (name: string, original: string | null = name): SlotDraft => ({
  key: `${original}-${name}`,
  name,
  original,
});

describe('validateSlots', () => {
  it('accepts unique, non-empty names', () => {
    expect(validateSlots([draft('Breakfast'), draft('Dinner')])).toEqual({ list: null, byKey: {} });
  });

  it('requires at least one slot', () => {
    expect(validateSlots([]).list).toBe('Keep at least one meal.');
  });

  it('flags empty and duplicate names (ignoring case and spaces)', () => {
    const a = draft('Lunch');
    const b = draft(' lunch ', null);
    const c = draft('  ', null);
    const { byKey } = validateSlots([a, b, c]);
    expect(byKey[b.key]).toBe('This meal already exists.');
    expect(byKey[c.key]).toBe('Give the meal a name.');
    expect(byKey[a.key]).toBeUndefined();
  });
});

describe('diffSlots', () => {
  it('returns the trimmed new list, renames and removals', () => {
    const result = diffSlots(
      ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
      [draft('Dinner'), draft(' Brunch ', 'Breakfast'), draft('Supper', null), draft('Lunch')],
    );
    expect(result).toEqual({
      slots: ['Dinner', 'Brunch', 'Supper', 'Lunch'],
      renamed: [{ from: 'Breakfast', to: 'Brunch' }],
      removed: ['Snack'],
    });
  });

  it('reports nothing for a pure reorder', () => {
    expect(diffSlots(['A', 'B'], [draft('B'), draft('A')])).toEqual({
      slots: ['B', 'A'],
      renamed: [],
      removed: [],
    });
  });
});
