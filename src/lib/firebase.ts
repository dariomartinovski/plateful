import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

import { missingEnvVars, readFirebaseConfig } from './env';

if (missingEnvVars.length > 0) {
  throw new Error(`Missing Firebase environment variables: ${missingEnvVars.join(', ')}`);
}

/**
 * Firebase app and Auth only. Firestore lives in ./db so the sign-in screen
 * doesn't have to download it.
 */
export const app = initializeApp(readFirebaseConfig(import.meta.env));

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
