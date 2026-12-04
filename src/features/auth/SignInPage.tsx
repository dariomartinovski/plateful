import { FirebaseError } from 'firebase/app';
import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';

import { FullScreenMessage } from '../../app/FullScreenMessage';
import { Spinner } from '../../app/ui/Skeleton';
import { useAuth } from './AuthContext';

function describeError(error: unknown): string | null {
  if (error instanceof FirebaseError) {
    // The user closing the popup is not an error worth showing.
    if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request')
      return null;
    if (error.code === 'auth/popup-blocked')
      return 'The sign-in popup was blocked. Allow popups for this site and try again.';
    if (error.code === 'auth/network-request-failed')
      return 'No connection. Sign in once while online; after that the app works offline.';
  }
  return 'Sign-in failed. Please try again.';
}

export function SignInPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading)
    return (
      <FullScreenMessage>
        <Spinner />
      </FullScreenMessage>
    );
  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== '/signin' ? from : '/'} replace />;
  }

  async function handleSignIn() {
    setPending(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-stone-50 px-6 text-center">
      <div>
        <h1 className="text-4xl font-bold tracking-tight text-green-700">Plateful</h1>
        <p className="mt-2 text-stone-600">Plan your meals. Know what to buy.</p>
      </div>
      <button
        type="button"
        onClick={handleSignIn}
        disabled={pending}
        className="flex min-h-12 w-full max-w-xs items-center justify-center gap-3 rounded-full border border-stone-300 bg-white px-6 font-medium text-stone-800 shadow-sm transition hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none disabled:opacity-60"
      >
        <GoogleIcon />
        {pending ? 'Signing in…' : 'Sign in with Google'}
      </button>
      {error && (
        <p role="alert" className="max-w-xs text-sm text-red-700">
          {error}
        </p>
      )}
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}
