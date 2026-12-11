import { orderBy, query } from 'firebase/firestore';
import { useMemo } from 'react';

import { useLiveQuery } from '../../lib/firestore';
import { householdCollection } from '../../lib/paths';
import type { Ingredient } from '../../types';
import { useHouseholdId } from '../household/householdContext';

/** All of the household's ingredients, sorted by name, kept live. */
export function useIngredients() {
  const hid = useHouseholdId();
  const q = useMemo(
    () => (hid ? query(householdCollection(hid, 'ingredients'), orderBy('nameLower')) : null),
    [hid],
  );
  return useLiveQuery<Ingredient>(q);
}
