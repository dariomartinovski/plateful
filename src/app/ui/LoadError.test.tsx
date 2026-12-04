import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { RetryContext } from '../retryContext';
import { LoadError } from './LoadError';

describe('LoadError', () => {
  it('explains the error in plain words and retries', async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    const error = Object.assign(new Error('Missing or insufficient permissions.'), {
      code: 'permission-denied',
    });
    render(
      <RetryContext.Provider value={retry}>
        <LoadError what="your dishes" error={error} />
      </RetryContext.Provider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load your dishes');
    expect(screen.getByText(/sign out and sign in again/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalled();
  });
});
