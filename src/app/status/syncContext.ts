import { createContext, useContext, useSyncExternalStore } from 'react';

import { syncState, type SyncState } from '../../lib/syncState';

/** True while Firestore has local writes that the server has not confirmed. */
export const PendingWritesContext = createContext<boolean>(false);

function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** The browser's online state, kept live. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export function useSyncState(): SyncState {
  return syncState(useOnline(), useContext(PendingWritesContext));
}
