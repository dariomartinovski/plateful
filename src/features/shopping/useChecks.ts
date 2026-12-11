import { query, where } from 'firebase/firestore';
import { useMemo } from 'react';

import { useLiveQuery } from '../../lib/firestore';
import { householdCollection } from '../../lib/paths';
import type { IsoDate, ShoppingCheck } from '../../types';
import { useHouseholdId } from '../household/householdContext';

/** Check documents for exactly this range, kept live (syncs across devices). */
export function useChecks(rangeStart: IsoDate, rangeEnd: IsoDate) {
  const hid = useHouseholdId();
  const q = useMemo(
    () =>
      hid
        ? query(
            householdCollection(hid, 'checks'),
            where('rangeStart', '==', rangeStart),
            where('rangeEnd', '==', rangeEnd),
          )
        : null,
    [hid, rangeStart, rangeEnd],
  );
  const result = useLiveQuery<ShoppingCheck>(q);
  const checkedIds = useMemo(
    () => new Set(result.data.filter((c) => c.checked).map((c) => c.ingredientId)),
    [result.data],
  );
  return { ...result, checkedIds };
}
