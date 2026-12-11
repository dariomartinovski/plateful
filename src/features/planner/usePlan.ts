import { orderBy, query, where } from 'firebase/firestore';
import { useMemo } from 'react';

import { useLiveQuery } from '../../lib/firestore';
import { householdCollection } from '../../lib/paths';
import type { IsoDate, PlanEntry } from '../../types';
import { useHouseholdId } from '../household/householdContext';

/** Plan entries with startDate <= date <= endDate (inclusive, "YYYY-MM-DD"), kept live. */
export function usePlan(startDate: IsoDate, endDate: IsoDate) {
  const hid = useHouseholdId();
  const q = useMemo(
    () =>
      hid
        ? query(
            householdCollection(hid, 'plan'),
            where('date', '>=', startDate),
            where('date', '<=', endDate),
            orderBy('date'),
          )
        : null,
    [hid, startDate, endDate],
  );
  return useLiveQuery<PlanEntry>(q);
}

/** Plan entries that use the given dish (e.g. to warn before deleting it), kept live. */
export function usePlanEntriesForDish(dishId: string | undefined) {
  const hid = useHouseholdId();
  const q = useMemo(
    () =>
      hid && dishId ? query(householdCollection(hid, 'plan'), where('dishId', '==', dishId)) : null,
    [hid, dishId],
  );
  return useLiveQuery<PlanEntry>(q);
}

/** Every plan entry (used where whole-plan counts are needed, e.g. settings). */
export function useAllPlanEntries() {
  const hid = useHouseholdId();
  const q = useMemo(() => (hid ? query(householdCollection(hid, 'plan')) : null), [hid]);
  return useLiveQuery<PlanEntry>(q);
}
