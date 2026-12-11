import { useSyncExternalStore } from 'react';

import { db } from '../../lib/db';
import { copyMyDishes } from './ops';

/*
 * A dish copy after joining a household runs while the app switches to that
 * household, so its progress can't live in the Join screen. It is kept here
 * (and in localStorage until it succeeds) so a banner can show it and offer
 * "Retry copying my dishes", even after a reload. Copies keep their ids, so a
 * retry is always safe.
 */

export interface PendingCopy {
  uid: string;
  fromHid: string;
  toHid: string;
}

const KEY = 'plateful.pendingDishCopy';
const EVENT = 'plateful:pending-dish-copy';
let running = false;

function read(): PendingCopy | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PendingCopy) : null;
  } catch {
    return null;
  }
}

let snapshot = { pending: read(), running };
function emit() {
  snapshot = { pending: read(), running };
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** The unfinished copy (if any) and whether it is running right now. */
export function usePendingCopy(): { pending: PendingCopy | null; running: boolean } {
  return useSyncExternalStore(subscribe, () => snapshot);
}

export function clearPendingCopy() {
  localStorage.removeItem(KEY);
  emit();
}

/** Copies the person's dishes, remembering the copy until it has succeeded. */
export async function runDishCopy(copy: PendingCopy): Promise<number> {
  localStorage.setItem(KEY, JSON.stringify(copy));
  running = true;
  emit();
  try {
    const count = await copyMyDishes(db, copy.uid, copy.fromHid, copy.toHid);
    localStorage.removeItem(KEY);
    return count;
  } finally {
    running = false;
    emit();
  }
}
