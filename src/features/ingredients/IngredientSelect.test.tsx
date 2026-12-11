import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'firebase/auth';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { firestoreMocks } from '../../test/firebaseMocks';
import type { Ingredient } from '../../types';
import { AuthContext, type AuthState } from '../auth/AuthContext';
import { HouseholdContext, type HouseholdState } from '../household/householdContext';
import { IngredientSelect } from './IngredientSelect';

vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('firebase/firestore')>()),
  doc: () => ({ id: firestoreMocks.nextId }),
  setDoc: (...args: unknown[]) => firestoreMocks.setDoc(...args),
}));
vi.mock('../../lib/paths', () => ({ householdCollection: () => ({}) }));

const ingredients: Ingredient[] = [
  { id: 'tomato', name: 'Tomato', nameLower: 'tomato', isStaple: false, inPantry: false },
  { id: 'banana', name: 'Banana', nameLower: 'banana', isStaple: false, inPantry: false },
];

const auth: AuthState = {
  user: { uid: 'user-1' } as User,
  loading: false,
  signInWithGoogle: async () => {},
  signOut: async () => {},
};

const household: HouseholdState = {
  householdId: 'household-1',
  household: null,
  member: null,
  members: [],
  loading: false,
  error: null,
};

function Harness({ onChange }: { onChange: (id: string | null) => void }) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <AuthContext.Provider value={auth}>
      <HouseholdContext.Provider value={household}>
        <IngredientSelect
          ingredients={ingredients}
          value={value}
          onChange={(id) => {
            setValue(id);
            onChange(id);
          }}
        />
      </HouseholdContext.Provider>
    </AuthContext.Provider>
  );
}

function setup() {
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(<Harness onChange={onChange} />);
  const input = screen.getByRole('combobox', { name: 'Ingredient' });
  return { user, input, onChange };
}

describe('IngredientSelect', () => {
  beforeEach(() => firestoreMocks.setDoc.mockClear());

  it('searches existing ingredients case-insensitively', async () => {
    const { user, input } = setup();
    await user.type(input, 'BAN');
    expect(screen.getByRole('option', { name: 'Banana' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Tomato' })).not.toBeInTheDocument();
  });

  it('selects an existing ingredient', async () => {
    const { user, input, onChange } = setup();
    await user.type(input, 'tom');
    await user.click(screen.getByRole('option', { name: 'Tomato' }));
    expect(onChange).toHaveBeenLastCalledWith('tomato');
    expect(firestoreMocks.setDoc).not.toHaveBeenCalled();
  });

  it('offers "Add" for a new name, creates the ingredient and selects it', async () => {
    const { user, input, onChange } = setup();
    await user.type(input, 'Greek yogurt  ');
    await user.click(screen.getByRole('option', { name: 'Add "Greek yogurt"' }));

    expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1);
    expect(firestoreMocks.setDoc.mock.calls[0]?.[1]).toEqual({
      name: 'Greek yogurt',
      nameLower: 'greek yogurt',
      isStaple: false,
      inPantry: false,
    });
    expect(onChange).toHaveBeenLastCalledWith(firestoreMocks.nextId);
    // Shown as selected straight away, before the live list includes it.
    expect(screen.getByText('Greek yogurt')).toBeInTheDocument();
  });

  it('shows tooltips on its icon controls', async () => {
    const { user, input } = setup();
    expect(document.querySelector('[title="Show options"]')).toBeInTheDocument();
    await user.type(input, 'tom');
    await user.click(screen.getByRole('option', { name: 'Tomato' }));
    expect(document.querySelector('[title="Clear"]')).toBeInTheDocument();
  });

  it('never creates a duplicate that differs only by case or whitespace', async () => {
    const { user, input, onChange } = setup();
    await user.type(input, 'TOMATO  ');
    expect(screen.queryByRole('option', { name: /^Add/ })).not.toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('tomato');
    expect(firestoreMocks.setDoc).not.toHaveBeenCalled();
  });
});
