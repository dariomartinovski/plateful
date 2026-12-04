import { onSnapshot, type FirestoreError, type Query } from 'firebase/firestore';
import { useEffect, useState } from 'react';

export interface LiveResult<T> {
  data: T;
  loading: boolean;
  error: FirestoreError | null;
}

interface Snapshot<T> {
  query: Query;
  data: T[];
  error: FirestoreError | null;
}

const EMPTY: never[] = [];

/**
 * Subscribes to a Firestore query with onSnapshot and returns its documents
 * with their ids. Pass a memoised query (useMemo) so it only resubscribes when
 * the query really changes; pass null to skip (e.g. while signed out).
 *
 * Server timestamps that are still pending (written offline) are read as local
 * estimates instead of null.
 */
export function useLiveQuery<T extends { id: string }>(query: Query | null): LiveResult<T[]> {
  const [snapshot, setSnapshot] = useState<Snapshot<T> | null>(null);

  useEffect(() => {
    if (!query) return;
    return onSnapshot(
      query,
      (snap) => {
        const data = snap.docs.map(
          (doc) => ({ ...doc.data({ serverTimestamps: 'estimate' }), id: doc.id }) as T,
        );
        setSnapshot({ query, data, error: null });
      },
      (error) => {
        console.error('Firestore subscription failed', error);
        setSnapshot({ query, data: [], error });
      },
    );
  }, [query]);

  if (!query) return { data: EMPTY, loading: false, error: null };
  // A snapshot for an older query is stale: we are still waiting for the new one.
  if (snapshot?.query !== query) return { data: EMPTY, loading: true, error: null };
  return { data: snapshot.data, loading: false, error: snapshot.error };
}

/** Removes undefined values: Firestore rejects them in writes. */
export function stripUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

/**
 * Result of creating a document. The id is known immediately and the local
 * cache (and every live hook) updates at once; `done` resolves only when the
 * server confirms, which never happens while offline, so do not block the UI
 * on it.
 */
export interface CreateResult {
  id: string;
  done: Promise<void>;
}
