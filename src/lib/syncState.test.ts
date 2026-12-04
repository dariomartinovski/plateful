import { describe, expect, it } from 'vitest';

import { syncState, SYNC_LABELS } from './syncState';

describe('syncState', () => {
  it('is "saved" online with nothing pending', () => {
    expect(syncState(true, false)).toBe('saved');
  });
  it('is "syncing" online with pending writes', () => {
    expect(syncState(true, true)).toBe('syncing');
  });
  it('is "offline" offline, and says changes are waiting when there are some', () => {
    expect(syncState(false, false)).toBe('offline');
    expect(syncState(false, true)).toBe('offlinePending');
  });
  it('has a label for every state', () => {
    expect(SYNC_LABELS.saved).toBe('All changes saved');
    expect(SYNC_LABELS.syncing).toBe('Syncing…');
    expect(SYNC_LABELS.offlinePending).toMatch(/offline/i);
  });
});
