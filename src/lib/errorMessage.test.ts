import { describe, expect, it } from 'vitest';

import { describeError, isChunkLoadError } from './errorMessage';

describe('describeError', () => {
  it('explains common Firestore codes in plain words', () => {
    expect(describeError({ code: 'permission-denied', message: 'x' })).toMatch(/sign out/i);
    expect(describeError({ code: 'unavailable', message: 'x' })).toMatch(/connection/i);
    expect(describeError({ code: 'unauthenticated', message: 'x' })).toMatch(/sign in/i);
    expect(describeError({ code: 'resource-exhausted', message: 'x' })).toMatch(/quota/i);
  });

  it('falls back to a generic message for anything else', () => {
    expect(describeError(new Error('boom'))).toBe('Something went wrong.');
    expect(describeError('weird')).toBe('Something went wrong.');
    expect(describeError(null)).toBe('Something went wrong.');
  });
});

describe('isChunkLoadError', () => {
  it('spots a failed lazy import (usually an old version after a deploy, or offline)', () => {
    expect(
      isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /assets/x.js')),
    ).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('boom'))).toBe(false);
  });
});
