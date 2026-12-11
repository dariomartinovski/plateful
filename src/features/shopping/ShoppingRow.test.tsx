import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { ShoppingItem } from '../../lib/shopping';
import { ShoppingRow } from './ShoppingRow';

const banana: ShoppingItem = {
  ingredientId: 'banana',
  name: 'Banana',
  isStaple: false,
  inPantry: false,
  totals: [{ amount: 3, unit: null }],
  unspecifiedCount: 0,
  sources: [
    {
      entryId: 'e1',
      dishId: 'p',
      dishTitle: 'Pancakes',
      ownerName: 'Me',
      date: '2026-12-08',
      slot: 'Breakfast',
      amount: 2,
      unit: null,
    },
    {
      entryId: 'e2',
      dishId: 'c',
      dishTitle: 'Chia pudding',
      ownerName: 'Me',
      date: '2026-12-09',
      slot: 'Breakfast',
      amount: 1,
      unit: null,
    },
  ],
};

function Harness({ onCheck }: { onCheck: (v: boolean) => void }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <ul>
      <ShoppingRow
        item={banana}
        checked={false}
        expanded={expanded}
        onCheck={onCheck}
        onToggleExpanded={() => setExpanded((v) => !v)}
      />
    </ul>
  );
}

describe('ShoppingRow', () => {
  it('shows the name and total, and reveals the breakdown on tap', async () => {
    const user = userEvent.setup();
    render(<Harness onCheck={() => {}} />);
    expect(screen.getByText('Banana')).toBeInTheDocument();
    expect(screen.getByText('×3')).toBeInTheDocument();
    expect(screen.queryByText(/for Pancakes/)).not.toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: /Banana/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/^2 for Pancakes \(Breakfast, /)).toBeInTheDocument();
    expect(screen.getByText(/^1 for Chia pudding \(Breakfast, /)).toBeInTheDocument();
  });

  it('reports checking the box', async () => {
    const user = userEvent.setup();
    const onCheck = vi.fn();
    render(<Harness onCheck={onCheck} />);
    await user.click(screen.getByRole('checkbox', { name: 'Got Banana' }));
    expect(onCheck).toHaveBeenCalledWith(true);
  });
});
