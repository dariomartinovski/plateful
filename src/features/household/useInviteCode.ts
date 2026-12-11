import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { db } from '../../lib/db';

/** The household's current invite code (owner only; others can't read it). */
export function useInviteCode(householdId: string | null, isOwner: boolean) {
  const key = isOwner && householdId ? householdId : null;
  const [state, setState] = useState<{ key: string; code: string | null } | null>(null);

  useEffect(() => {
    if (!key) return;
    return onSnapshot(
      doc(db, 'households', key, 'private', 'invite'),
      (snap) => setState({ key, code: (snap.get('code') as string | undefined) ?? null }),
      (error) => {
        console.error('Could not load the invite code', error);
        setState({ key, code: null });
      },
    );
  }, [key]);

  const current = state?.key === key ? state : null;
  return { code: current?.code ?? null, loading: !!key && !current };
}
