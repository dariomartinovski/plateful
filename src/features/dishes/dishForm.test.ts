import { describe, expect, it } from 'vitest';

import {
  duplicateIngredientIds,
  emptyDishForm,
  formToDish,
  hasErrors,
  parseNumber,
  validateDishForm,
  type DishFormValues,
  type LineDraft,
} from './dishForm';

const row = (patch: Partial<LineDraft>): LineDraft => ({
  key: crypto.randomUUID(),
  ingredientId: null,
  amount: '',
  unit: '',
  ...patch,
});

const form = (patch: Partial<DishFormValues>): DishFormValues => ({
  ...emptyDishForm(),
  title: 'Pancakes',
  ...patch,
});

describe('parseNumber', () => {
  it('accepts decimals with a dot or a comma', () => {
    expect(parseNumber('1.5')).toBe(1.5);
    expect(parseNumber(' 1,5 ')).toBe(1.5);
    expect(parseNumber('.5')).toBe(0.5);
  });

  it('rejects empty and non-numeric text', () => {
    expect(parseNumber('')).toBeNaN();
    expect(parseNumber('abc')).toBeNaN();
    expect(parseNumber('1.2.3')).toBeNaN();
  });
});

describe('validateDishForm', () => {
  it('accepts a minimal dish', () => {
    expect(hasErrors(validateDishForm(form({})))).toBe(false);
  });

  it('requires a title', () => {
    expect(validateDishForm(form({ title: '   ' })).title).toBeDefined();
  });

  it('requires whole servings of at least 1', () => {
    expect(validateDishForm(form({ servings: '0' })).servings).toBeDefined();
    expect(validateDishForm(form({ servings: '1.5' })).servings).toBeDefined();
    expect(validateDishForm(form({ servings: '' })).servings).toBeDefined();
    expect(validateDishForm(form({ servings: '4' })).servings).toBeUndefined();
  });

  it('requires prep lead days to be a whole number of 0 or more', () => {
    expect(validateDishForm(form({ prepLeadDays: '-1' })).prepLeadDays).toBeDefined();
    expect(validateDishForm(form({ prepLeadDays: '1' })).prepLeadDays).toBeUndefined();
  });

  it('ignores completely empty rows', () => {
    expect(hasErrors(validateDishForm(form({ lines: [row({}), row({})] })))).toBe(false);
  });

  it('flags a row with an amount or unit but no ingredient', () => {
    const bad = row({ amount: '2' });
    expect(validateDishForm(form({ lines: [bad] })).lines[bad.key]?.ingredient).toBeDefined();
  });

  it('flags a non-positive or non-numeric amount', () => {
    const zero = row({ ingredientId: 'a', amount: '0' });
    const text = row({ ingredientId: 'b', amount: 'lots' });
    const errors = validateDishForm(form({ lines: [zero, text] }));
    expect(errors.lines[zero.key]?.amount).toBeDefined();
    expect(errors.lines[text.key]?.amount).toBeDefined();
  });
});

describe('duplicateIngredientIds', () => {
  it('finds ingredients used on more than one row', () => {
    const lines = [
      row({ ingredientId: 'a' }),
      row({ ingredientId: 'b' }),
      row({ ingredientId: 'a' }),
    ];
    expect([...duplicateIngredientIds(lines)]).toEqual(['a']);
  });
});

describe('formToDish', () => {
  it('converts values, drops empty rows and dedupes categories', () => {
    const data = formToDish(
      form({
        title: '  Pancakes ',
        servings: '4',
        prepLeadDays: '1',
        notes: ' Mix. ',
        categories: ['Breakfast', 'breakfast ', 'Work'],
        lines: [
          row({ ingredientId: 'flour', amount: '200', unit: 'g' }),
          row({}),
          row({ ingredientId: 'egg', amount: '1,5' }),
          row({ ingredientId: 'salt' }),
        ],
      }),
    );
    expect(data).toEqual({
      title: 'Pancakes',
      servings: 4,
      prepLeadDays: 1,
      notes: 'Mix.',
      categories: ['Breakfast', 'Work'],
      lines: [
        { ingredientId: 'flour', amount: 200, unit: 'g' },
        { ingredientId: 'egg', amount: 1.5, unit: null },
        { ingredientId: 'salt', amount: null, unit: null },
      ],
    });
  });
});
