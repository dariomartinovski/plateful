import {
  FirestoreError,
  getDoc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { FullScreenMessage } from '../../app/FullScreenMessage';
import { useToast } from '../../app/toast/toastContext';
import { LoadError } from '../../app/ui/LoadError';
import { Spinner } from '../../app/ui/Skeleton';
import { db } from '../../lib/db';
import { buildBootstrapDocs, displayNameFor, planBootstrap } from '../../lib/household';
import { householdDoc, memberDoc, membersCollection, userDoc } from '../../lib/paths';
import type { Household, Member } from '../../types';
import { useAuth } from '../auth/AuthContext';
import { HouseholdContext, type HouseholdState } from './householdContext';
import { returnAfterRemoval } from './ops';

interface PersonSnap {
  uid: string;
  exists: boolean;
  householdId: string | null;
  /** True when the answer came from the local cache only (the server may know better). */
  fromCache: boolean;
}

interface DocSnap<T> {
  key: string;
  data: T | null;
  fromCache: boolean;
}

const isPermissionDenied = (e: Error) =>
  e instanceof FirestoreError && e.code === 'permission-denied';

/**
 * Creates the solo household of a new person (id = uid) in one batched write,
 * or only the user document when the household already exists (migrated data).
 */
async function bootstrap(uid: string, displayName: string) {
  const household = await getDoc(householdDoc(uid));
  const plan = planBootstrap({ userExists: false, householdExists: household.exists() });
  if (plan === 'none') return;
  const docs = buildBootstrapDocs({ uid, displayName }, serverTimestamp());
  const batch = writeBatch(db);
  batch.set(userDoc(uid), docs.user);
  if (plan === 'createAll') {
    batch.set(householdDoc(uid), docs.household);
    batch.set(memberDoc(uid, uid), docs.member);
  }
  await batch.commit();
}

/**
 * Loads users/{uid} and the household it points to, creating the solo
 * household on first sign-in. Renders its children only once the household
 * is known; until then the usual loading screen.
 */
export function HouseholdProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [person, setPerson] = useState<PersonSnap | null>(null);
  const [household, setHousehold] = useState<DocSnap<Household> | null>(null);
  const [error, setError] = useState<{ key: string; error: Error } | null>(null);
  const bootstrapped = useRef<string | null>(null);

  // 1. The person's own document. Metadata changes are included so a "missing"
  //    answer from the cache is followed by the server's answer.
  //    Local writes that the server hasn't confirmed yet (first sign-in, join,
  //    leave) are skipped: listening to a household before the batch that
  //    makes you a member has landed is refused by the rules, and Firestore
  //    doesn't retry a refused listener.
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      userDoc(uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.metadata.hasPendingWrites) return;
        setPerson({
          uid,
          exists: snap.exists(),
          householdId: (snap.data()?.householdId as string | undefined) ?? null,
          fromCache: snap.metadata.fromCache,
        });
      },
      (e) => setError({ key: uid, error: e }),
    );
  }, [uid]);

  // 2. First sign-in: only once the server has confirmed there is no user document.
  const needsBootstrap = !!user && person?.uid === user.uid && !person.exists && !person.fromCache;
  useEffect(() => {
    if (!needsBootstrap || !user || bootstrapped.current === user.uid) return;
    bootstrapped.current = user.uid;
    bootstrap(user.uid, displayNameFor(user)).catch((e: Error) => {
      console.error('Could not set up the household', e);
      setError({ key: user.uid, error: e });
    });
  }, [needsBootstrap, user]);

  // 3. The household and its members. Keyed by household and person, so data
  //    from a previous household is never shown after a switch.
  const householdId = person?.uid === uid ? person.householdId : null;
  /** Bumped to listen again after a refusal that turned out not to be a removal. */
  const [attempt, setAttempt] = useState(0);
  const key = `${householdId}/${uid}/${attempt}`;
  const [members, setMembers] = useState<{ key: string; data: Member[] } | null>(null);
  /** The household this person lost access to (removed by its owner), by key. */
  const [lostKey, setLostKey] = useState<string | null>(null);
  const lastName = useRef<string | null>(null);
  useEffect(() => {
    if (!householdId || !uid) return;
    const onError = (e: Error) => {
      if (isPermissionDenied(e)) setLostKey(key);
      else setError({ key, error: e });
    };
    const stopHousehold = onSnapshot(
      householdDoc(householdId),
      { includeMetadataChanges: true },
      (snap) => {
        const data = snap.exists() ? ({ ...snap.data(), id: snap.id } as Household) : null;
        if (data) lastName.current = data.name;
        setHousehold({ key, data, fromCache: snap.metadata.fromCache });
      },
      onError,
    );
    const stopMembers = onSnapshot(
      membersCollection(householdId),
      (snap) =>
        setMembers({
          key,
          data: snap.docs.map((d) => ({ ...d.data(), uid: d.id }) as Member),
        }),
      onError,
    );
    return () => {
      stopHousehold();
      stopMembers();
    };
  }, [householdId, uid, key]);

  // 4. A listener was refused. Ask the server:
  //    - still a member: a race (e.g. the household had just been created);
  //      listen again (a few times at most);
  //    - not a member, and users/{uid} still points here: removed by the owner;
  //      go home and say so;
  //    - users/{uid} points elsewhere: a switch (join/leave) is under way.
  const toast = useToast();
  const handledLoss = useRef<string | null>(null);
  useEffect(() => {
    if (!user || !householdId || lostKey !== key || handledLoss.current === key) return;
    handledLoss.current = key;
    const name = lastName.current;
    (async () => {
      try {
        const snap = await getDocFromServer(householdDoc(householdId));
        const memberUids = (snap.get('memberUids') as string[] | undefined) ?? [];
        if (memberUids.includes(user.uid)) {
          if (attempt >= 3) throw new Error('Could not open your household. Please try again.');
          setAttempt((n) => n + 1);
          return;
        }
      } catch (e) {
        if (!isPermissionDenied(e as Error)) throw e;
      }
      const fresh = await getDocFromServer(userDoc(user.uid));
      if (fresh.get('householdId') !== householdId) return;
      await returnAfterRemoval(db, { uid: user.uid, displayName: displayNameFor(user) });
      toast.show(name ? `You were removed from ${name}.` : 'You were removed from the household.');
    })().catch((e: Error) => {
      console.error('Could not return to your own household', e);
      handledLoss.current = null;
      setError({ key, error: e });
    });
  }, [user, householdId, key, lostKey, attempt, toast]);

  const currentHousehold = household?.key === key ? household : null;
  const currentMembers = members?.key === key ? members.data : null;
  const currentMember = currentMembers?.find((m) => m.uid === uid) ?? null;
  const lost = lostKey === key;
  const currentError = error && (error.key === uid || error.key === key) ? error.error : null;
  const missingHousehold =
    !!currentHousehold && !currentHousehold.data && !currentHousehold.fromCache;
  const ready = !!householdId && !lost && !!currentHousehold?.data && !!currentMember;

  const value = useMemo<HouseholdState>(
    () => ({
      householdId: ready ? householdId : null,
      household: currentHousehold?.data ?? null,
      member: currentMember,
      members: currentMembers ?? [],
      loading: !ready && !currentError,
      error: currentError ?? (missingHousehold ? new Error('Household not found.') : null),
    }),
    [
      ready,
      householdId,
      currentHousehold,
      currentMember,
      currentMembers,
      currentError,
      missingHousehold,
    ],
  );

  if (value.error) {
    return (
      <FullScreenMessage>
        <div className="mx-auto max-w-sm text-left">
          <LoadError what="your household" error={value.error} />
        </div>
      </FullScreenMessage>
    );
  }
  if (!ready) {
    // Missing documents seen only in the offline cache: wait for the server.
    const offlineSetup =
      (person?.uid === uid && !person.exists && person.fromCache) ||
      (!!currentHousehold && !currentHousehold.data && currentHousehold.fromCache);
    return (
      <FullScreenMessage>
        <Spinner />
        {offlineSetup && (
          <p className="text-sm text-stone-600">
            Waiting for a connection to finish setting up your account…
          </p>
        )}
      </FullScreenMessage>
    );
  }
  return <HouseholdContext.Provider value={value}>{children}</HouseholdContext.Provider>;
}
