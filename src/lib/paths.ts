import { collection, doc } from 'firebase/firestore';

import { db } from './db';

/** All user data lives under users/{uid}/..., matching the security rules. */
export const userCollection = (
  uid: string,
  name: 'ingredients' | 'dishes' | 'plan' | 'checks' | 'settings',
) => collection(db, 'users', uid, name);

export const settingsDoc = (uid: string) => doc(db, 'users', uid, 'settings', 'main');
