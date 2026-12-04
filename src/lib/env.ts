import type { FirebaseOptions } from 'firebase/app';

/** Maps each Firebase config field to the VITE_* variable it is read from. */
const ENV_KEYS = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  storageBucket: 'VITE_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'VITE_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'VITE_FIREBASE_APP_ID',
} as const satisfies Record<string, keyof ImportMetaEnv>;

type Env = Partial<Record<string, string | undefined>>;

/** Names of required VITE_FIREBASE_* variables that are missing or empty. */
export function findMissingEnvVars(env: Env): string[] {
  return Object.values(ENV_KEYS).filter((key) => !env[key]?.trim());
}

export function readFirebaseConfig(env: Env): FirebaseOptions {
  return Object.fromEntries(
    Object.entries(ENV_KEYS).map(([field, key]) => [field, env[key]?.trim()]),
  ) as FirebaseOptions;
}

export const missingEnvVars = findMissingEnvVars(import.meta.env);
