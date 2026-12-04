import { describe, expect, it } from 'vitest';

import type { Dish, PlanEntry } from '../../types';
import { cellKey, groupEntries, suggestedSlot, visibleSlots } from './plannerModel';

const entry = (id: string, date: string, slot: string, dishId: string): PlanEntry => ({
  id,
  date,
  slot,
  dishId,
  servingsOverride: null,
});

describe('groupEntries', () => {
  it('groups by day and slot and sorts by dish title, deleted dishes last', () => {
    const dishes = new Map([
      ['b', { title: 'Bread' } as Dish],
      ['a', { title: 'Apple pie' } as Dish],
    ]);
    const groups = groupEntries(
      [
        entry('1', '2026-12-07', 'Dinner', 'b'),
        entry('2', '2026-12-07', 'Dinner', 'gone'),
        entry('3', '2026-12-07', 'Dinner', 'a'),
        entry('4', '2026-12-08', 'Dinner', 'a'),
      ],
      dishes,
    );
    expect(groups.get(cellKey('2026-12-07', 'Dinner'))?.map((e) => e.id)).toEqual(['3', '1', '2']);
    expect(groups.get(cellKey('2026-12-08', 'Dinner'))).toHaveLength(1);
  });
});

describe('visibleSlots', () => {
  it('keeps configured slots and appends slots only used by entries', () => {
    expect(
      visibleSlots(
        ['Breakfast', 'Dinner'],
        [entry('1', '2026-12-07', 'Brunch', 'x'), entry('2', '2026-12-07', 'Dinner', 'x')],
      ),
    ).toEqual(['Breakfast', 'Dinner', 'Brunch']);
  });
});

describe('suggestedSlot', () => {
  const slots = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
  it('matches a category to a slot name, ignoring case', () => {
    expect(suggestedSlot({ categories: ['Work', 'dinner'] }, slots)).toBe('Dinner');
  });
  it('falls back to the first slot', () => {
    expect(suggestedSlot({ categories: ['Work'] }, slots)).toBe('Breakfast');
  });
});
