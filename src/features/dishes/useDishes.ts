import { orderBy, query } from 'firebase/firestore';
import { useMemo } from 'react';

import { useLiveQuery } from '../../lib/firestore';
import { userCollection } from '../../lib/paths';
import type { Dish } from '../../types';
import { useUid } from '../auth/AuthContext';

/** All of the user's dishes, newest first, kept live. */
export function useDishes() {
  const uid = useUid();
  const q = useMemo(
    () => (uid ? query(userCollection(uid, 'dishes'), orderBy('createdAt', 'desc')) : null),
    [uid],
  );
  return useLiveQuery<Dish>(q);
}
