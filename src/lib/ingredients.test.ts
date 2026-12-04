import { describe, expect, it } from 'vitest';

import { dish, ingredient, line } from '../test/fixtures';
import { countUsage, duplicateKey, findDuplicateGroups, planMerge } from './ingredients';

describe('planMerge', () => {
  const omelette = dish('omelette', 'Omelette', [line('eggs', 3, 'pcs'), line('salt')]);
  const cake = dish('cake', 'Cake', [line('flour', 200, 'g'), line('eggs', 2)]);
  const quiche = dish('quiche', 'Quiche', [line('egg', 4), line('eggs', 1)]);
  const salad = dish('salad', 'Salad', [line('lettuce')]);

  it('repoints every line using the source to the target, keeping amounts, units and order', () => {
    const { updates } = planMerge('eggs', 'egg', [omelette]);
    expect(updates).toEqual([
      {
        dishId: 'omelette',
        title: 'Omelette',
        lines: [line('egg', 3, 'pcs'), line('salt')],
        hasDuplicate: false,
      },
    ]);
  });

  it('updates multiple dishes and leaves dishes that do not use the source untouched', () => {
    const { updates } = planMerge('eggs', 'egg', [omelette, cake, salad]);
    expect(updates.map((u) => u.dishId)).toEqual(['omelette', 'cake']);
  });

  it('keeps both lines when a dish ends up with the target twice, and flags it', () => {
    const { updates } = planMerge('eggs', 'egg', [quiche]);
    expect(updates[0]).toEqual({
      dishId: 'quiche',
      title: 'Quiche',
      lines: [line('egg', 4), line('egg', 1)],
      hasDuplicate: true,
    });
  });

  it('does nothing when source and target are the same', () => {
    expect(planMerge('egg', 'egg', [quiche]).updates).toEqual([]);
  });
});

describe('countUsage', () => {
  it('counts dishes using each ingredient, once per dish', () => {
    const usage = countUsage([
      dish('a', 'A', [line('egg'), line('egg'), line('milk')]),
      dish('b', 'B', [line('egg')]),
    ]);
    expect(usage.get('egg')).toBe(2);
    expect(usage.get('milk')).toBe(1);
    expect(usage.get('flour')).toBeUndefined();
  });
});

describe('duplicateKey', () => {
  it('ignores case, extra spaces and a trailing "s"', () => {
    expect(duplicateKey('  Eggs ')).toBe('egg');
    expect(duplicateKey('egg')).toBe('egg');
    expect(duplicateKey('Greek   yogurts')).toBe('greek yogurt');
    expect(duplicateKey('s')).toBe('s');
  });
});

describe('findDuplicateGroups', () => {
  it('groups likely duplicates, most used first, and skips singles', () => {
    const groups = findDuplicateGroups(
      [
        ingredient('1', 'Egg'),
        ingredient('2', 'eggs'),
        ingredient('3', 'Milk'),
        ingredient('4', 'EGG '),
      ],
      new Map([
        ['2', 5],
        ['1', 1],
      ]),
    );
    expect(groups.map((g) => g.map((i) => i.id))).toEqual([['2', '1', '4']]);
  });
});
