import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'firebase/auth';
import { describe, expect, it, vi } from 'vitest';

import { firestoreMocks } from '../../test/firebaseMocks';
import type { Ingredient } from '../../types';
import { AuthContext, type AuthState } from '../auth/AuthContext';
import { DishEditor } from './DishEditor';
import { DEFAULT_CATEGORIES, emptyDishForm } from './dishForm';

vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('firebase/firestore')>()),
  doc: () => ({ id: firestoreMocks.nextId }),
  setDoc: (...args: unknown[]) => firestoreMocks.setDoc(...args),
}));
vi.mock('../../lib/paths', () => ({ userCollection: () => ({}), settingsDoc: () => ({}) }));

const ingredients: Ingredient[] = [
  { id: 'flour', name: 'Flour', nameLower: 'flour', isStaple: false, inPantry: false },
  { id: 'egg', name: 'Egg', nameLower: 'egg', isStaple: false, inPantry: false },
];

const auth: AuthState = {
  user: { uid: 'user-1' } as User,
  loading: false,
  signInWithGoogle: async () => {},
  signOut: async () => {},
};

function setup() {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(
    <AuthContext.Provider value={auth}>
      <DishEditor
        initialValues={emptyDishForm()}
        ingredients={ingredients}
        categorySuggestions={DEFAULT_CATEGORIES}
        submitLabel="Save dish"
        onSubmit={onSubmit}
        onCancel={() => {}}
      />
    </AuthContext.Provider>,
  );
  const save = screen.getByRole('button', { name: 'Save dish' });
  const rows = () => screen.queryAllByRole('listitem', { name: /^Ingredient row/ });
  return { user, onSubmit, save, rows };
}

async function chooseIngredient(user: ReturnType<typeof userEvent.setup>, n: number, name: string) {
  await user.type(screen.getByRole('combobox', { name: `Ingredient ${n}` }), name);
  await user.click(screen.getByRole('option', { name }));
}

describe('DishEditor', () => {
  it('keeps Save disabled until a title is entered', async () => {
    const { user, save } = setup();
    expect(save).toBeDisabled();
    expect(screen.getByText('Title is required.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Title'), 'Pancakes');
    expect(save).toBeEnabled();
  });

  it('shows an error and disables Save when servings is below 1', async () => {
    const { user, save } = setup();
    await user.type(screen.getByLabelText('Title'), 'Pancakes');
    const servings = screen.getByLabelText('Servings');
    await user.clear(servings);
    await user.type(servings, '0');

    expect(servings).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByText('Servings must be a whole number of at least 1.')).not.toHaveLength(
      0,
    );
    expect(save).toBeDisabled();
  });

  it('adds and removes ingredient rows', async () => {
    const { user, rows } = setup();
    expect(rows()).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }));
    expect(rows()).toHaveLength(3);

    await user.type(screen.getByLabelText('Amount 2'), '5');
    await user.click(screen.getByRole('button', { name: 'Remove ingredient 2' }));
    expect(rows()).toHaveLength(2);
    expect(screen.getByLabelText('Amount 1')).toHaveValue('');
    expect(screen.getByLabelText('Amount 2')).toHaveValue('');
  });

  it('gives every icon-only button a tooltip', () => {
    setup();
    for (const button of screen.getAllByRole('button')) {
      if (!button.textContent?.trim()) expect(button).toHaveAttribute('title');
    }
    expect(screen.getByRole('button', { name: 'Remove ingredient 1' })).toHaveAttribute(
      'title',
      'Remove ingredient',
    );
  });

  it('reorders rows with the move buttons', async () => {
    const { user, rows } = setup();
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.type(screen.getByLabelText('Amount 1'), '1');
    await user.type(screen.getByLabelText('Amount 2'), '2');

    expect(screen.getByRole('button', { name: 'Move ingredient 1 up' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Move ingredient 2 up' }));
    expect(within(rows()[0]!).getByLabelText('Amount 1')).toHaveValue('2');
    expect(within(rows()[1]!).getByLabelText('Amount 2')).toHaveValue('1');
  });

  it('blocks a row with an amount but no ingredient', async () => {
    const { user, save } = setup();
    await user.type(screen.getByLabelText('Title'), 'Pancakes');
    await user.type(screen.getByLabelText('Amount 1'), '200');
    expect(screen.getAllByText('Choose an ingredient or clear this row.')).not.toHaveLength(0);
    expect(save).toBeDisabled();
  });

  it('warns, but does not block, when an ingredient is added twice', async () => {
    const { user, save } = setup();
    await user.type(screen.getByLabelText('Title'), 'Pancakes');
    await chooseIngredient(user, 1, 'Egg');
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }));
    await chooseIngredient(user, 2, 'Egg');

    expect(screen.getAllByText('This ingredient is already in the list.')).toHaveLength(2);
    expect(save).toBeEnabled();
  });

  it('submits cleaned-up data and ignores empty rows', async () => {
    const { user, save, onSubmit } = setup();
    await user.type(screen.getByLabelText('Title'), '  Pancakes ');
    await chooseIngredient(user, 1, 'Flour');
    await user.type(screen.getByLabelText('Amount 1'), '1,5');
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.click(save);

    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Pancakes',
      servings: 2,
      categories: [],
      prepLeadDays: 0,
      notes: '',
      lines: [{ ingredientId: 'flour', amount: 1.5, unit: null }],
    });
  });
});
