import { orderBy, query } from 'firebase/firestore';
import { useMemo } from 'react';

import { useLiveQuery } from '../../lib/firestore';
import { householdCollection } from '../../lib/paths';
import type { Dish } from '../../types';
import { useHouseholdId } from '../household/householdContext';

/** All of the household's dishes, newest first, kept live. */
export function useDishes() {
  const hid = useHouseholdId();
  const q = useMemo(
    () => (hid ? query(householdCollection(hid, 'dishes'), orderBy('createdAt', 'desc')) : null),
    [hid],
  );
  return useLiveQuery<Dish>(q);
}
