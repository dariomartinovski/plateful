import { onSnapshot } from 'firebase/firestore';
import { useEffect, useState, type ReactNode } from 'react';

import { householdCollection, householdSettingsDoc, personalSettingsDoc } from '../../lib/paths';
import { PendingWritesContext } from './syncContext';

const COLLECTIONS = ['ingredients', 'dishes', 'plan', 'checks'] as const;

/**
 * Watches snapshot metadata (hasPendingWrites) on the household's data and the
 * person's settings so
 * the header can say "Syncing…" or "All changes saved". The SDK shares these
 * listeners with the screens' own identical queries; nothing is cached here.
 */
export function PendingWritesProvider({
  householdId,
  uid,
  children,
}: {
  householdId: string;
  uid: string;
  children: ReactNode;
}) {
  // One key for "this person in this household"; pending state resets when it changes.
  const scope = `${householdId}/${uid}`;
  const [pending, setPending] = useState<{ scope: string; sources: ReadonlySet<string> }>({
    scope,
    sources: new Set(),
  });

  useEffect(() => {
    const mark = (source: string, isPending: boolean) =>
      setPending((prev) => {
        const sources = new Set(prev.scope === scope ? prev.sources : []);
        if (isPending) sources.add(source);
        else sources.delete(source);
        return { scope, sources };
      });
    const options = { includeMetadataChanges: true };
    const onError = (error: unknown) => console.error('Sync status listener failed', error);
    const unsubscribers = [
      ...COLLECTIONS.map((name) =>
        onSnapshot(
          householdCollection(householdId, name),
          options,
          (snap) => mark(name, snap.metadata.hasPendingWrites),
          onError,
        ),
      ),
      onSnapshot(
        householdSettingsDoc(householdId),
        options,
        (snap) => mark('settings', snap.metadata.hasPendingWrites),
        onError,
      ),
      onSnapshot(
        personalSettingsDoc(uid),
        options,
        (snap) => mark('personal', snap.metadata.hasPendingWrites),
        onError,
      ),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [householdId, uid, scope]);

  const hasPending = pending.scope === scope && pending.sources.size > 0;
  return (
    <PendingWritesContext.Provider value={hasPending}>{children}</PendingWritesContext.Provider>
  );
}
