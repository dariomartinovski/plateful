import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ingredient } from '../../test/fixtures';
import { PantryList } from './PantryList';

const ingredients = [
  ingredient('eggs', 'Eggs', { inPantry: true }),
  ingredient('milk', 'Milk'),
  ingredient('salt', 'Salt', { isStaple: true }),
];

function setup() {
  const onToggle = vi.fn();
  const user = userEvent.setup();
  render(<PantryList ingredients={ingredients} onToggle={onToggle} />);
  return { onToggle, user };
}

describe('PantryList', () => {
  it('shows "I have it" state for each ingredient', () => {
    setup();
    expect(screen.getByRole('switch', { name: 'I have Eggs' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'I have Milk' })).not.toBeChecked();
  });

  it('toggles an ingredient into and out of the pantry', async () => {
    const { onToggle, user } = setup();
    await user.click(screen.getByRole('switch', { name: 'I have Milk' }));
    expect(onToggle).toHaveBeenLastCalledWith('milk', true);
    await user.click(screen.getByRole('switch', { name: 'I have Eggs' }));
    expect(onToggle).toHaveBeenLastCalledWith('eggs', false);
  });

  it('shows staples as always available, with the toggle disabled', async () => {
    const { onToggle, user } = setup();
    const salt = screen.getByRole('switch', { name: 'I have Salt' });
    expect(salt).toBeChecked();
    expect(salt).toBeDisabled();
    expect(screen.getByText(/always available/i)).toBeInTheDocument();
    await user.click(salt);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('filters by pantry state and searches by name', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Not in pantry' }));
    expect(screen.getAllByRole('switch').map((s) => s.getAttribute('aria-label'))).toEqual([
      'I have Milk',
    ]);
    await user.click(screen.getByRole('button', { name: 'In pantry' }));
    expect(screen.getAllByRole('switch')).toHaveLength(2); // Eggs and the staple
    await user.click(screen.getByRole('button', { name: 'All' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search ingredients' }), 'sal');
    expect(screen.getAllByRole('switch').map((s) => s.getAttribute('aria-label'))).toEqual([
      'I have Salt',
    ]);
  });
});
