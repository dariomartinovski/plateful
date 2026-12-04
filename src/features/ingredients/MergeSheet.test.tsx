import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { dish, ingredient, line } from '../../test/fixtures';
import { MergeSheet } from './MergeSheet';

const tomato = ingredient('tomato', 'Tomato');
const tomatoes = ingredient('tomatoes', 'Tomatoes');
const onion = ingredient('onion', 'Onion');
const dishes = [
  dish('salad', 'Salad', [line('tomatoes', 2, 'pcs'), line('onion')]),
  dish('sauce', 'Sauce', [line('tomato', 400, 'g'), line('tomatoes', 2, 'pcs')]),
  dish('soup', 'Onion soup', [line('onion', 3, 'pcs')]),
];

function setup(initialTargetId?: string) {
  const onMerge = vi.fn();
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(
    <MergeSheet
      source={tomatoes}
      initialTargetId={initialTargetId}
      ingredients={[tomato, tomatoes, onion]}
      dishes={dishes}
      onMerge={onMerge}
      onClose={onClose}
    />,
  );
  return { onMerge, onClose, user };
}

describe('MergeSheet', () => {
  it('needs a target before merging, and does not offer the source itself', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Merge' })).toBeDisabled();
    expect(screen.queryByRole('option', { name: 'Tomatoes' })).not.toBeInTheDocument();
  });

  it('previews the dishes that will change, flagging double lines', async () => {
    const { onMerge, user } = setup();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Merge into' }), 'tomato');

    expect(screen.getByText('2 dishes will be updated')).toBeInTheDocument();
    expect(screen.getByText('Salad')).toBeInTheDocument();
    expect(screen.getByText('Sauce')).toBeInTheDocument();
    expect(screen.queryByText('Onion soup')).not.toBeInTheDocument();
    expect(screen.getByText(/will list Tomato twice/i)).toBeInTheDocument();
    expect(screen.getByText(/“Tomatoes” will then be deleted/)).toBeInTheDocument();
    expect(onMerge).not.toHaveBeenCalled();
  });

  it('confirms with the target and the planned dish updates', async () => {
    const { onMerge, user } = setup('tomato');
    await user.click(screen.getByRole('button', { name: 'Merge into Tomato' }));

    expect(onMerge).toHaveBeenCalledTimes(1);
    const [target, updates] = onMerge.mock.calls[0]!;
    expect(target).toBe(tomato);
    expect(updates).toEqual([
      {
        dishId: 'salad',
        title: 'Salad',
        lines: [line('tomato', 2, 'pcs'), line('onion')],
        hasDuplicate: false,
      },
      {
        dishId: 'sauce',
        title: 'Sauce',
        lines: [line('tomato', 400, 'g'), line('tomato', 2, 'pcs')],
        hasDuplicate: true,
      },
    ]);
  });

  it('cancels without merging', async () => {
    const { onMerge, onClose, user } = setup('tomato');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(onMerge).not.toHaveBeenCalled();
  });
});
