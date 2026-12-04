/*
 * What the header's save indicator shows. Pure: no React, no Firebase.
 */
export type SyncState = 'saved' | 'syncing' | 'offline' | 'offlinePending';

/** `pending` = Firestore has local writes the server has not confirmed yet. */
export function syncState(online: boolean, pending: boolean): SyncState {
  if (!online) return pending ? 'offlinePending' : 'offline';
  return pending ? 'syncing' : 'saved';
}

export const SYNC_LABELS: Record<SyncState, string> = {
  saved: 'All changes saved',
  syncing: 'Syncing…',
  offline: 'Offline',
  offlinePending: 'Offline · changes will sync later',
};
