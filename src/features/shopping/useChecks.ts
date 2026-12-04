import { query, where } from 'firebase/firestore';
import { useMemo } from 'react';

import { useLiveQuery } from '../../lib/firestore';
import { userCollection } from '../../lib/paths';
import type { IsoDate, ShoppingCheck } from '../../types';
import { useUid } from '../auth/AuthContext';

/** Check documents for exactly this range, kept live (syncs across devices). */
export function useChecks(rangeStart: IsoDate, rangeEnd: IsoDate) {
  const uid = useUid();
  const q = useMemo(
    () =>
      uid
        ? query(
            userCollection(uid, 'checks'),
            where('rangeStart', '==', rangeStart),
            where('rangeEnd', '==', rangeEnd),
          )
        : null,
    [uid, rangeStart, rangeEnd],
  );
  const result = useLiveQuery<ShoppingCheck>(q);
  const checkedIds = useMemo(
    () => new Set(result.data.filter((c) => c.checked).map((c) => c.ingredientId)),
    [result.data],
  );
  return { ...result, checkedIds };
}
