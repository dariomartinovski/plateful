import { useEffect } from 'react';

import { useToast } from '../../app/toast/toastContext';
import { secondaryButton } from '../../app/ui/buttons';
import { useUid } from '../auth/AuthContext';
import { useHouseholdId } from './householdContext';
import { clearPendingCopy, runDishCopy, usePendingCopy } from './pendingCopy';

/** Shows a dish copy that is running or failed after joining, with a retry. */
export function PendingCopyBanner() {
  const uid = useUid();
  const householdId = useHouseholdId();
  const { pending, running } = usePendingCopy();
  const toast = useToast();
  const stale = !!pending && (pending.uid !== uid || pending.toHid !== householdId);

  // A copy into a household the person has since left (or another account's): forget it.
  useEffect(() => {
    if (stale) clearPendingCopy();
  }, [stale]);

  if (!pending || stale) return null;

  function retry() {
    if (!pending) return;
    runDishCopy(pending)
      .then(() => toast.success('Your dishes were copied.'))
      .catch(toast.failed('Could not copy your dishes'));
  }

  return (
    <div
      role="status"
      className="mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm md:mx-8"
    >
      {running ? (
        <span>Copying your dishes…</span>
      ) : (
        <>
          <span className="min-w-0 flex-1">Your dishes weren't copied yet.</span>
          <button type="button" onClick={retry} className={secondaryButton}>
            Retry copying my dishes
          </button>
        </>
      )}
    </div>
  );
}
