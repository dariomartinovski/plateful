import { describe, expect, it } from 'vitest';

import { findMissingEnvVars, readFirebaseConfig } from './env';

const complete = {
  VITE_FIREBASE_API_KEY: 'key',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo',
  VITE_FIREBASE_STORAGE_BUCKET: 'demo.appspot.com',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
  VITE_FIREBASE_APP_ID: '1:123:web:abc',
};

describe('env', () => {
  it('reports nothing missing for a complete config', () => {
    expect(findMissingEnvVars(complete)).toEqual([]);
  });

  it('reports missing and blank variables', () => {
    const { VITE_FIREBASE_API_KEY: _omit, ...rest } = complete;
    void _omit;
    expect(findMissingEnvVars({ ...rest, VITE_FIREBASE_APP_ID: '  ' })).toEqual([
      'VITE_FIREBASE_API_KEY',
      'VITE_FIREBASE_APP_ID',
    ]);
  });

  it('maps variables to Firebase options', () => {
    expect(readFirebaseConfig(complete)).toMatchObject({ apiKey: 'key', projectId: 'demo' });
  });
});
