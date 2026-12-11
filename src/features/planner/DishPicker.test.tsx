import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Timestamp } from 'firebase/firestore';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import type { Dish } from '../../types';
import { DishPicker } from './DishPicker';

const dish = (
  id: string,
  title: string,
  categories: string[],
  ingredientIds: string[] = [],
): Dish => ({
  id,
  title,
  categories,
  servings: 2,
  notes: '',
  prepLeadDays: 0,
  lines: ingredientIds.map((ingredientId) => ({ ingredientId, amount: null, unit: null })),
  createdAt: Timestamp.fromMillis(0),
  lastCookedAt: null,
  ownerUid: 'me',
  ownerName: 'Me',
});

const dishes = [
  dish('pancakes', 'Pancakes', ['Breakfast'], ['banana']),
  dish('curry', 'Chicken curry', ['Dinner']),
  dish('chia', 'Chia pudding', ['Breakfast', 'Work'], ['banana']),
];
const ingredients = [{ id: 'banana', name: 'Banana' }];

function setup(list: Dish[] = dishes) {
  const onPick = vi.fn();
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <DishPicker
        title="Add to Dinner"
        subtitle="Mon 7 Dec"
        dishes={list}
        ingredients={ingredients}
        onPick={onPick}
        onClose={onClose}
      />
    </MemoryRouter>,
  );
  const names = () =>
    within(screen.getByRole('list', { name: 'Dishes' }))
      .getAllByRole('button')
      .map((b) => b.querySelector('.font-medium')?.textContent);
  return { user, onPick, onClose, names };
}

describe('DishPicker', () => {
  it('opens as a labelled dialog listing every dish by title', () => {
    const { names } = setup();
    expect(screen.getByRole('dialog', { name: 'Add to Dinner' })).toBeInTheDocument();
    expect(screen.getByText('Mon 7 Dec')).toBeInTheDocument();
    expect(names()).toEqual(['Chia pudding', 'Chicken curry', 'Pancakes']);
  });

  it('searches titles and ingredient names', async () => {
    const { user, names } = setup();
    await user.type(screen.getByRole('searchbox', { name: 'Search dishes' }), 'curry');
    expect(names()).toEqual(['Chicken curry']);

    await user.clear(screen.getByRole('searchbox', { name: 'Search dishes' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search dishes' }), 'banana');
    expect(names()).toEqual(['Chia pudding', 'Pancakes']);
  });

  it('filters by category chips', async () => {
    const { user, names } = setup();
    const filter = screen.getByRole('group', { name: 'Filter by category' });
    await user.click(within(filter).getByRole('button', { name: 'Work' }));
    expect(names()).toEqual(['Chia pudding']);

    await user.click(within(filter).getByRole('button', { name: 'Dinner' }));
    expect(names()).toEqual(['Chia pudding', 'Chicken curry']);
  });

  it('shows a message when nothing matches', async () => {
    const { user } = setup();
    await user.type(screen.getByRole('searchbox', { name: 'Search dishes' }), 'lasagne');
    expect(screen.getByText('No dishes match.')).toBeInTheDocument();
  });

  it('calls onPick with the chosen dish', async () => {
    const { user, onPick } = setup();
    await user.click(screen.getByRole('button', { name: /Chicken curry/ }));
    expect(onPick).toHaveBeenCalledWith(dishes[1]);
  });

  it('closes with the close button or Escape', async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('links to the dish editor when there are no dishes yet', () => {
    setup([]);
    expect(screen.getByRole('link', { name: 'Add your first dish' })).toHaveAttribute(
      'href',
      '/dishes/new',
    );
  });
});
