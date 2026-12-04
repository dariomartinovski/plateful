import { render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { AuthContext, type AuthState } from './AuthContext';
import { RequireAuth } from './RequireAuth';

function renderAt(path: string, auth: Partial<AuthState>) {
  const value: AuthState = {
    user: null,
    loading: false,
    signInWithGoogle: async () => {},
    signOut: async () => {},
    ...auth,
  };
  const router = createMemoryRouter(
    [
      { path: '/signin', element: <p>Sign-in screen</p> },
      { element: <RequireAuth />, children: [{ path: '/dishes', element: <p>Dishes screen</p> }] },
    ],
    { initialEntries: [path] },
  );
  render(
    <AuthContext.Provider value={value}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
}

describe('RequireAuth', () => {
  it('redirects to sign-in when logged out', async () => {
    renderAt('/dishes', { user: null });
    expect(await screen.findByText('Sign-in screen')).toBeInTheDocument();
  });

  it('renders the protected screen when signed in', async () => {
    renderAt('/dishes', { user: { uid: 'u1' } as User });
    expect(await screen.findByText('Dishes screen')).toBeInTheDocument();
  });

  it('waits while the session is being restored', () => {
    renderAt('/dishes', { loading: true });
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });
});
