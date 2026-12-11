import { describe, expect, it } from 'vitest';

import { dish, ingredient } from '../test/fixtures';
import type { Dish, Ingredient } from '../types';
import { planDishCopy } from './dishCopy';

const ids = () => {
  let n = 0;
  return () => `new-${++n}`;
};

const makeIngredient = ({
  id,
  name,
  ...extra
}: Partial<Ingredient> & { id: string; name: string }) => ingredient(id, name, extra);
const makeDish = ({ id, title = 'Dish', lines = [], ...extra }: Partial<Dish> & { id: string }) =>
  dish(id, title, lines, extra);

const line = (ingredientId: string, amount: number | null = 1) => ({
  ingredientId,
  amount,
  unit: null,
});

describe('planDishCopy', () => {
  const sourceIngredients = [
    makeIngredient({ id: 's-egg', name: 'Egg', isStaple: false }),
    makeIngredient({ id: 's-salt', name: '  Salt ', isStaple: true }),
  ];
  const mine = makeDish({
    id: 'd1',
    title: 'Omelette',
    ownerUid: 'me',
    ownerName: 'Me',
    lines: [line('s-egg', 3), line('s-salt', null)],
  });
  const theirs = makeDish({ id: 'd2', ownerUid: 'them', lines: [line('s-egg')] });

  it('remaps ingredients that already exist in the target by name', () => {
    const target = [makeIngredient({ id: 't-egg', name: 'Egg' })];
    const plan = planDishCopy([mine], sourceIngredients, target, 'me', ids());
    expect(plan.dishesToWrite).toHaveLength(1);
    expect(plan.dishesToWrite[0]!.lines[0]).toEqual(line('t-egg', 3));
  });

  it('creates missing ingredients with new ids and copies isStaple', () => {
    const target = [makeIngredient({ id: 't-egg', name: 'Egg' })];
    const plan = planDishCopy([mine], sourceIngredients, target, 'me', ids());
    expect(plan.ingredientsToCreate).toEqual([
      { id: 'new-1', name: 'Salt', nameLower: 'salt', isStaple: true, inPantry: false },
    ]);
    expect(plan.dishesToWrite[0]!.lines[1]).toEqual(line('new-1', null));
  });

  it('matches names ignoring case and surrounding whitespace', () => {
    const target = [
      makeIngredient({ id: 't-egg', name: 'EGG ', nameLower: 'egg ' }),
      makeIngredient({ id: 't-salt', name: 'salt' }),
    ];
    const plan = planDishCopy([mine], sourceIngredients, target, 'me', ids());
    expect(plan.ingredientsToCreate).toEqual([]);
    expect(plan.dishesToWrite[0]!.lines.map((l) => l.ingredientId)).toEqual(['t-egg', 't-salt']);
  });

  it('keeps each dish id and everything else on the dish', () => {
    const plan = planDishCopy([mine], sourceIngredients, [], 'me', ids());
    expect({ ...plan.dishesToWrite[0], lines: [] }).toEqual({ ...mine, lines: [] });
  });

  it('skips dishes owned by someone else', () => {
    const plan = planDishCopy([mine, theirs], sourceIngredients, [], 'me', ids());
    expect(plan.dishesToWrite.map((d) => d.id)).toEqual(['d1']);
  });

  it('creates an ingredient only once even when several dishes use it', () => {
    const other = makeDish({ id: 'd3', ownerUid: 'me', lines: [line('s-salt')] });
    const plan = planDishCopy([mine, other], sourceIngredients, [], 'me', ids());
    expect(plan.ingredientsToCreate.map((i) => i.name)).toEqual(['Egg', 'Salt']);
    expect(plan.dishesToWrite[1]!.lines[0]?.ingredientId).toBe(
      plan.dishesToWrite[0]!.lines[1]?.ingredientId,
    );
  });

  it('does not create ingredients only used by skipped dishes', () => {
    const plan = planDishCopy([theirs], sourceIngredients, [], 'me', ids());
    expect(plan).toEqual({ ingredientsToCreate: [], dishesToWrite: [] });
  });

  it('gives the same result when repeated after the first copy', () => {
    const first = planDishCopy([mine], sourceIngredients, [], 'me', ids());
    const target = first.ingredientsToCreate.map((i) => makeIngredient(i));
    const second = planDishCopy([mine], sourceIngredients, target, 'me', ids());
    expect(second.ingredientsToCreate).toEqual([]);
    expect(second.dishesToWrite).toEqual(first.dishesToWrite);
  });

  it('drops lines whose ingredient no longer exists', () => {
    const broken = makeDish({ id: 'd4', ownerUid: 'me', lines: [line('gone'), line('s-egg')] });
    const plan = planDishCopy([broken], sourceIngredients, [], 'me', ids());
    expect(plan.dishesToWrite[0]!.lines).toEqual([line('new-1')]);
  });
});
