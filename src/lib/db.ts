import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

import { app, emulatorsEnabled } from './firebase';

/**
 * Firestore with an IndexedDB cache shared by all open tabs, so data loads
 * instantly from cache and writes made offline are queued and synced later.
 */
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (emulatorsEnabled) connectFirestoreEmulator(db, '127.0.0.1', 8080);
