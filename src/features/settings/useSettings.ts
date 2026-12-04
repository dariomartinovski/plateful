import { onSnapshot, type FirestoreError } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import type { LiveResult } from '../../lib/firestore';
import { settingsDoc } from '../../lib/paths';
import { DEFAULT_SETTINGS, type Settings } from '../../types';
import { useUid } from '../auth/AuthContext';
import { normalizeSettings } from './normalizeSettings';

interface Snapshot {
  uid: string;
  data: Settings;
  error: FirestoreError | null;
}

/**
 * The user's settings, kept live. When users/{uid}/settings/main does not
 * exist (or a field is missing) the defaults are used; nothing is written.
 */
export function useSettings(): LiveResult<Settings> {
  const uid = useUid();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      settingsDoc(uid),
      (snap) => setSnapshot({ uid, data: normalizeSettings(snap.data()), error: null }),
      (error) => {
        console.error('Could not load settings', error);
        setSnapshot({ uid, data: DEFAULT_SETTINGS, error });
      },
    );
  }, [uid]);

  if (!uid) return { data: DEFAULT_SETTINGS, loading: false, error: null };
  if (snapshot?.uid !== uid) return { data: DEFAULT_SETTINGS, loading: true, error: null };
  return { data: snapshot.data, loading: false, error: snapshot.error };
}
