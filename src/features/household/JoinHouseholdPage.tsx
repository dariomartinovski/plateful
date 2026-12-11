import { getDoc } from 'firebase/firestore';
import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { PageHeader } from '../../app/PageHeader';
import { useOnline } from '../../app/status/syncContext';
import { useToast } from '../../app/toast/toastContext';
import { primaryButton, secondaryButton } from '../../app/ui/buttons';
import { db } from '../../lib/db';
import { formatCode, isInviteCode, normalizeCode } from '../../lib/inviteCode';
import { householdDoc } from '../../lib/paths';
import { useDishes } from '../dishes/useDishes';
import { useCurrentPerson, useHousehold } from './householdContext';
import { JOIN_FAILED, JoinError, joinHousehold } from './ops';
import { runDishCopy } from './pendingCopy';

/** Settings > Join a household: enter a code, choose whether to bring your dishes. */
export function JoinHouseholdPage() {
  const { householdId, household } = useHousehold();
  const me = useCurrentPerson();
  const dishes = useDishes();
  const online = useOnline();
  const toast = useToast();
  const navigate = useNavigate();
  const inputId = useId();
  const [code, setCode] = useState('');
  const [bringDishes, setBringDishes] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!householdId || !household || !me) return null;
  const fromHid = householdId;
  const shared = household.memberUids.length > 1;
  const myDishes = dishes.data.filter((d) => d.ownerUid === me.uid).length;
  const ready = isInviteCode(code);

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const person = { uid: me!.uid, displayName: me!.name };
      // Dishes are copied below, after the switch, so progress can be shown.
      const { householdId: toHid } = await joinHousehold(db, person, fromHid, code, false);
      const name = (await getDoc(householdDoc(toHid)).catch(() => null))?.get('name') as
        string | undefined;
      toast.success(name ? `You joined ${name}.` : 'You joined the household.');
      if (bringDishes && myDishes > 0) {
        runDishCopy({ uid: person.uid, fromHid, toHid })
          .then((n) => toast.success(`${n} ${n === 1 ? 'dish' : 'dishes'} copied.`))
          .catch(toast.failed('Could not copy your dishes'));
      }
      navigate('/dishes');
    } catch (e) {
      if (e instanceof JoinError) setError(e.message);
      else {
        console.error('Could not join', e);
        setError(online ? JOIN_FAILED : "You're offline. Joining needs a connection.");
      }
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Join a household" back="/settings" />
      <div className="mx-auto max-w-lg space-y-4 px-4 py-4 md:px-8 md:py-6">
        {shared ? (
          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
            <p>
              You share <strong>{household.name}</strong> with others. Leave it first, then join
              another household.
            </p>
            <Link to="/settings/household" className={secondaryButton}>
              Go to Household
            </Link>
          </div>
        ) : (
          <form
            className="space-y-4 rounded-xl border border-stone-200 bg-white p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready && !busy) void join();
            }}
          >
            <div>
              <label htmlFor={inputId} className="mb-1 block font-medium">
                Invite code
              </label>
              <input
                id={inputId}
                value={formatCode(code)}
                onChange={(e) => {
                  setCode(normalizeCode(e.target.value).slice(0, 8));
                  setError(null);
                }}
                placeholder="K7M2-9QXP"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                inputMode="text"
                aria-invalid={!!error}
                aria-describedby={error ? `${inputId}-error` : undefined}
                className="block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 font-mono text-2xl tracking-widest uppercase focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none"
              />
              {error && (
                <p id={`${inputId}-error`} role="alert" className="mt-1 text-sm text-red-700">
                  {error}
                </p>
              )}
            </div>

            <p className="text-sm text-stone-600">
              You'll share dishes, ingredients, the pantry, the plan and the shopping list with
              everyone there. Your dishes can be copied into this household. Your current household
              stays saved and you return to it if you leave.
            </p>

            <label className="flex min-h-11 items-start gap-3">
              <input
                type="checkbox"
                checked={bringDishes}
                onChange={(e) => setBringDishes(e.target.checked)}
                className="mt-1 size-5 accent-green-700"
              />
              <span>
                <span className="block font-medium">Bring my dishes</span>
                <span className="block text-sm text-stone-600">
                  {myDishes === 0
                    ? "You don't have any dishes yet."
                    : `Copies your ${myDishes} ${myDishes === 1 ? 'dish' : 'dishes'}, still owned by you. Ingredients are matched by name.`}
                </span>
              </span>
            </label>

            {!online && (
              <p className="text-sm text-amber-800">You're offline. Joining needs a connection.</p>
            )}
            <button type="submit" disabled={!ready || busy || !online} className={primaryButton}>
              {busy ? 'Joining…' : 'Join household'}
            </button>
          </form>
        )}
      </div>
    </>
  );
}
