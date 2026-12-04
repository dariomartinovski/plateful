import { orderBy, query, where } from 'firebase/firestore';
import { useMemo } from 'react';

import { useLiveQuery } from '../../lib/firestore';
import { userCollection } from '../../lib/paths';
import type { IsoDate, PlanEntry } from '../../types';
import { useUid } from '../auth/AuthContext';

/** Plan entries with startDate <= date <= endDate (inclusive, "YYYY-MM-DD"), kept live. */
export function usePlan(startDate: IsoDate, endDate: IsoDate) {
  const uid = useUid();
  const q = useMemo(
    () =>
      uid
        ? query(
            userCollection(uid, 'plan'),
            where('date', '>=', startDate),
            where('date', '<=', endDate),
            orderBy('date'),
          )
        : null,
    [uid, startDate, endDate],
  );
  return useLiveQuery<PlanEntry>(q);
}

/** Plan entries that use the given dish (e.g. to warn before deleting it), kept live. */
export function usePlanEntriesForDish(dishId: string | undefined) {
  const uid = useUid();
  const q = useMemo(
    () =>
      uid && dishId ? query(userCollection(uid, 'plan'), where('dishId', '==', dishId)) : null,
    [uid, dishId],
  );
  return useLiveQuery<PlanEntry>(q);
}

/** Every plan entry (used where whole-plan counts are needed, e.g. settings). */
export function useAllPlanEntries() {
  const uid = useUid();
  const q = useMemo(() => (uid ? query(userCollection(uid, 'plan')) : null), [uid]);
  return useLiveQuery<PlanEntry>(q);
}
