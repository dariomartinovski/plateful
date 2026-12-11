import { doc, onSnapshot, type FirestoreError } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { db } from '../../lib/db';
import type { LiveResult } from '../../lib/firestore';
import { householdSettingsDoc, personalSettingsDoc } from '../../lib/paths';
import { mergeSettingsData } from '../../lib/settingsSplit';
import { DEFAULT_SETTINGS, type Settings } from '../../types';
import { useUid } from '../auth/AuthContext';
import { useHouseholdId } from '../household/householdContext';
import { normalizeSettings } from './normalizeSettings';

type Raw = Record<string, unknown> | undefined;

interface Part {
  path: string;
  data: Raw;
  error: FirestoreError | null;
}

/** Live data of one settings document (by path; null = not signed in yet). */
function useSettingsDoc(path: string | null): Part | null {
  const [part, setPart] = useState<Part | null>(null);
  useEffect(() => {
    if (!path) return;
    return onSnapshot(
      doc(db, path),
      (snap) => setPart({ path, data: snap.data(), error: null }),
      (error) => {
        console.error('Could not load settings', error);
        setPart({ path, data: undefined, error });
      },
    );
  }, [path]);
  return path && part?.path === path ? part : null;
}

/**
 * The settings the UI uses: the household's shared settings merged with the
 * person's own display preferences. Missing documents or fields fall back to
 * the defaults; nothing is written.
 */
export function useSettings(): LiveResult<Settings> {
  const uid = useUid();
  const hid = useHouseholdId();
  const household = useSettingsDoc(hid ? householdSettingsDoc(hid).path : null);
  const personal = useSettingsDoc(uid ? personalSettingsDoc(uid).path : null);

  if (!uid || !hid) return { data: DEFAULT_SETTINGS, loading: false, error: null };
  if (!household || !personal) return { data: DEFAULT_SETTINGS, loading: true, error: null };
  return {
    data: normalizeSettings(mergeSettingsData(household.data, personal.data)),
    loading: false,
    error: household.error ?? personal.error,
  };
}
