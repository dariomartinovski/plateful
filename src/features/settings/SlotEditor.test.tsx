import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SlotEditor } from './SlotEditor';

function setup(counts: [string, number][] = []) {
  const onSave = vi.fn();
  const user = userEvent.setup();
  render(
    <SlotEditor
      slots={['Breakfast', 'Lunch', 'Dinner']}
      entryCounts={new Map(counts)}
      onSave={onSave}
    />,
  );
  const names = () =>
    within(screen.getByRole('list', { name: 'Meals' }))
      .getAllByRole('textbox')
      .map((i) => (i as HTMLInputElement).value);
  return { onSave, user, names };
}

describe('SlotEditor', () => {
  it('adds, renames and reorders meals, then saves the changes', async () => {
    const { onSave, user, names } = setup();
    expect(screen.queryByRole('button', { name: 'Save meals' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    await user.type(screen.getByRole('textbox', { name: 'Meal 4 name' }), 'Snack');
    const lunch = screen.getByRole('textbox', { name: 'Meal 2 name' });
    await user.clear(lunch);
    await user.type(lunch, 'Brunch');
    await user.click(screen.getByRole('button', { name: 'Move Dinner up' }));
    expect(names()).toEqual(['Breakfast', 'Dinner', 'Brunch', 'Snack']);

    await user.click(screen.getByRole('button', { name: 'Save meals' }));
    expect(onSave).toHaveBeenCalledWith({
      slots: ['Breakfast', 'Dinner', 'Brunch', 'Snack'],
      renamed: [{ from: 'Lunch', to: 'Brunch' }],
      removed: [],
    });
  });

  it('blocks saving empty or duplicate names', async () => {
    const { onSave, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    expect(screen.getByText('Give the meal a name.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save meals' })).toBeDisabled();

    await user.type(screen.getByRole('textbox', { name: 'Meal 4 name' }), 'lunch');
    expect(screen.getByText('This meal already exists.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save meals' })).toBeDisabled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps at least one meal', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Remove Breakfast' }));
    await user.click(screen.getByRole('button', { name: 'Remove Lunch' }));
    expect(screen.getByRole('button', { name: 'Remove Dinner' })).toBeDisabled();
  });

  it('warns before renaming or removing meals that have planned entries', async () => {
    const { onSave, user } = setup([
      ['Lunch', 3],
      ['Dinner', 1],
    ]);
    const lunch = screen.getByRole('textbox', { name: 'Meal 2 name' });
    await user.clear(lunch);
    await user.type(lunch, 'Midday');
    await user.click(screen.getByRole('button', { name: 'Remove Dinner' }));
    await user.click(screen.getByRole('button', { name: 'Save meals' }));

    const dialog = screen.getByRole('alertdialog');
    expect(
      within(dialog).getByText(/3 planned meals in Lunch will move to Midday/),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Dinner is removed\. Its 1 planned meal stays in the plan/),
    ).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'Save meals' }));
    expect(onSave).toHaveBeenCalledWith({
      slots: ['Breakfast', 'Midday'],
      renamed: [{ from: 'Lunch', to: 'Midday' }],
      removed: ['Dinner'],
    });
  });

  it('saves straight away when no planned meals are affected', async () => {
    const { onSave, user } = setup([['Breakfast', 5]]);
    await user.click(screen.getByRole('button', { name: 'Remove Dinner' }));
    await user.click(screen.getByRole('button', { name: 'Save meals' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onSave).toHaveBeenCalledWith({
      slots: ['Breakfast', 'Lunch'],
      renamed: [],
      removed: ['Dinner'],
    });
  });
});
