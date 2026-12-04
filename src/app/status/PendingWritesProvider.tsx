import { onSnapshot } from 'firebase/firestore';
import { useEffect, useState, type ReactNode } from 'react';

import { settingsDoc, userCollection } from '../../lib/paths';
import { PendingWritesContext } from './syncContext';

const COLLECTIONS = ['ingredients', 'dishes', 'plan', 'checks'] as const;

/**
 * Watches snapshot metadata (hasPendingWrites) on all of the user's data so
 * the header can say "Syncing…" or "All changes saved". The SDK shares these
 * listeners with the screens' own identical queries; nothing is cached here.
 */
export function PendingWritesProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [pending, setPending] = useState<{ uid: string; sources: ReadonlySet<string> }>({
    uid,
    sources: new Set(),
  });

  useEffect(() => {
    const mark = (source: string, isPending: boolean) =>
      setPending((prev) => {
        const sources = new Set(prev.uid === uid ? prev.sources : []);
        if (isPending) sources.add(source);
        else sources.delete(source);
        return { uid, sources };
      });
    const options = { includeMetadataChanges: true };
    const onError = (error: unknown) => console.error('Sync status listener failed', error);
    const unsubscribers = [
      ...COLLECTIONS.map((name) =>
        onSnapshot(
          userCollection(uid, name),
          options,
          (snap) => mark(name, snap.metadata.hasPendingWrites),
          onError,
        ),
      ),
      onSnapshot(
        settingsDoc(uid),
        options,
        (snap) => mark('settings', snap.metadata.hasPendingWrites),
        onError,
      ),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [uid]);

  const hasPending = pending.uid === uid && pending.sources.size > 0;
  return (
    <PendingWritesContext.Provider value={hasPending}>{children}</PendingWritesContext.Provider>
  );
}
