import { orderBy, query } from 'firebase/firestore';
import { useMemo } from 'react';

import { useLiveQuery } from '../../lib/firestore';
import { userCollection } from '../../lib/paths';
import type { Ingredient } from '../../types';
import { useUid } from '../auth/AuthContext';

/** All of the user's ingredients, sorted by name, kept live. */
export function useIngredients() {
  const uid = useUid();
  const q = useMemo(
    () => (uid ? query(userCollection(uid, 'ingredients'), orderBy('nameLower')) : null),
    [uid],
  );
  return useLiveQuery<Ingredient>(q);
}
