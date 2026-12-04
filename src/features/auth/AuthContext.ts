import type { User } from 'firebase/auth';
import { createContext, useContext } from 'react';

export interface AuthState {
  /** The signed-in user, or null when signed out. */
  user: User | null;
  /** True until Firebase has restored (or ruled out) a previous session. */
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/** The signed-in user's uid, or null when signed out. */
export function useUid(): string | null {
  return useAuth().user?.uid ?? null;
}
