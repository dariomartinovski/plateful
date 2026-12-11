import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { PageHeader } from '../../app/PageHeader';
import { useOnline } from '../../app/status/syncContext';
import { useToast } from '../../app/toast/toastContext';
import { ConfirmDialog } from '../../app/ui/ConfirmDialog';
import { dangerButton, primaryButton, secondaryButton } from '../../app/ui/buttons';
import { db } from '../../lib/db';
import { formatCode } from '../../lib/inviteCode';
import type { Member } from '../../types';
import { useHousehold, useCurrentPerson } from './householdContext';
import {
  createOrRegenerateInvite,
  leaveHousehold,
  removeMember,
  renameHousehold,
  transferOwnership,
} from './ops';
import { useInviteCode } from './useInviteCode';

const inputClass =
  'block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-green-700 focus:ring-1 focus:ring-green-700 focus:outline-none';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

type Dialog =
  | { kind: 'remove'; member: Member }
  | { kind: 'transfer'; member: Member }
  | { kind: 'leave' }
  | { kind: 'regenerate' }
  | null;

/** Settings > Household: name, members, invite code, leave / remove / transfer. */
export function HouseholdPage() {
  const { householdId, household, members } = useHousehold();
  const me = useCurrentPerson();
  const online = useOnline();
  const toast = useToast();
  const isOwner = !!me && household?.ownerUid === me.uid;
  const invite = useInviteCode(householdId, isOwner);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [copyDishes, setCopyDishes] = useState(false);
  const [name, setName] = useState<string | null>(null);

  if (!householdId || !household || !me) return null;
  const hid = householdId;
  const person = { uid: me.uid, displayName: me.name };
  const shared = household.memberUids.length > 1;
  const sorted = [...members].sort(
    (a, b) =>
      Number(b.role === 'owner') - Number(a.role === 'owner') ||
      a.displayName.localeCompare(b.displayName),
  );

  /** Runs one action with a busy state; errors become a toast. */
  async function run(label: string, action: () => Promise<unknown>, failure: string) {
    setBusy(label);
    try {
      await action();
      return true;
    } catch (error) {
      toast.failed(failure)(error);
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function saveName() {
    const trimmed = name?.trim();
    if (!trimmed || trimmed === household?.name) return setName(null);
    if (await run('rename', () => renameHousehold(db, hid, trimmed), 'Could not rename')) {
      setName(null);
      toast.success('Name saved.');
    }
  }

  async function newCode() {
    const ok = await run(
      'invite',
      () => createOrRegenerateInvite(db, hid, invite.code),
      'Could not create a code',
    );
    setDialog(null);
    if (ok)
      toast.success(
        invite.code ? 'New code ready. The old one no longer works.' : 'Invite code ready.',
      );
  }

  async function copyCode() {
    if (!invite.code) return;
    try {
      await navigator.clipboard.writeText(formatCode(invite.code));
      toast.success('Code copied.');
    } catch {
      toast.show('Could not copy. Select the code and copy it.', 'error');
    }
  }

  async function confirm() {
    if (!dialog) return;
    const householdName = household!.name;
    if (dialog.kind === 'regenerate') return newCode();
    if (dialog.kind === 'remove') {
      const { member } = dialog;
      if (await run('dialog', () => removeMember(db, hid, member.uid), 'Could not remove')) {
        toast.success(`${member.displayName} was removed.`);
      }
    } else if (dialog.kind === 'transfer') {
      const { member } = dialog;
      if (
        await run(
          'dialog',
          () => transferOwnership(db, hid, me!.uid, member.uid),
          'Could not transfer ownership',
        )
      ) {
        toast.success(`${member.displayName} is now the owner.`);
      }
    } else {
      // The app switches to the person's own household when this succeeds.
      if (
        await run('dialog', () => leaveHousehold(db, person, hid, copyDishes), 'Could not leave')
      ) {
        toast.success(`You left ${householdName}.`);
        return;
      }
    }
    setDialog(null);
  }

  const offlineNote = !online && (
    <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
      You're offline. Household changes need a connection.
    </p>
  );
  const disabled = !online || !!busy;

  return (
    <>
      <PageHeader title="Household" back="/settings" />
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-4 md:px-8 md:py-6">
        {offlineNote}

        <Section title="Name">
          {isOwner && name !== null ? (
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                void saveName();
              }}
            >
              <input
                aria-label="Household name"
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                autoFocus
              />
              <div className="flex gap-2">
                <button type="submit" disabled={disabled || !name.trim()} className={primaryButton}>
                  {busy === 'rename' ? 'Saving…' : 'Save'}
                </button>
                <button type="button" onClick={() => setName(null)} className={secondaryButton}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-lg font-medium">{household.name}</p>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setName(household.name)}
                  disabled={disabled}
                  className={secondaryButton}
                >
                  Rename
                </button>
              )}
            </div>
          )}
        </Section>

        <Section title={`Members (${members.length} of 10)`}>
          <ul className="divide-y divide-stone-100">
            {sorted.map((m) => (
              <li key={m.uid} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1 truncate font-medium">
                  {m.displayName}
                  {m.uid === me.uid && <span className="font-normal text-stone-500"> (you)</span>}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    m.role === 'owner'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {m.role === 'owner' ? 'Owner' : 'Member'}
                </span>
                {isOwner && m.uid !== me.uid && (
                  <div className="flex w-full gap-2 sm:w-auto">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => setDialog({ kind: 'transfer', member: m })}
                      className={`${secondaryButton} flex-1 px-3 text-sm sm:flex-none`}
                    >
                      Make owner
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => setDialog({ kind: 'remove', member: m })}
                      className={`${dangerButton} flex-1 px-3 text-sm sm:flex-none`}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>

        {isOwner && (
          <Section title="Invite code">
            <p className="text-sm text-stone-600">
              Share this code with someone to let them join. Anyone who has it can join, up to 10
              members.
            </p>
            {invite.loading ? (
              <p className="text-sm text-stone-500">Loading…</p>
            ) : invite.code ? (
              <div className="flex flex-wrap items-center gap-2">
                <code className="mr-auto rounded-lg bg-stone-100 px-3 py-2 font-mono text-2xl tracking-widest select-all">
                  {formatCode(invite.code)}
                </code>
                <button type="button" onClick={() => void copyCode()} className={secondaryButton}>
                  Copy
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setDialog({ kind: 'regenerate' })}
                  className={secondaryButton}
                >
                  Regenerate
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={disabled}
                onClick={() => void newCode()}
                className={primaryButton}
              >
                {busy === 'invite' ? 'Creating…' : 'Create invite code'}
              </button>
            )}
          </Section>
        )}

        <Section title={shared ? 'Leave' : 'Join another household'}>
          {shared ? (
            isOwner ? (
              <p className="text-sm text-stone-600">
                You're the owner. Make someone else the owner before you leave.
              </p>
            ) : (
              <>
                <p className="text-sm text-stone-600">
                  You go back to your own household. Your dishes stay here, with your name.
                </p>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setCopyDishes(false);
                    setDialog({ kind: 'leave' });
                  }}
                  className={dangerButton}
                >
                  Leave {household.name}
                </button>
              </>
            )
          ) : (
            <>
              <p className="text-sm text-stone-600">
                Got a code from someone? Join their household to share dishes, the plan and the
                shopping list.
              </p>
              <Link to="/settings/join" className={secondaryButton}>
                Join a household
              </Link>
            </>
          )}
        </Section>
      </div>

      <ConfirmDialog
        open={dialog?.kind === 'remove'}
        title={dialog?.kind === 'remove' ? `Remove ${dialog.member.displayName}?` : ''}
        confirmLabel={busy === 'dialog' ? 'Removing…' : 'Remove'}
        danger
        busy={busy === 'dialog'}
        onConfirm={() => void confirm()}
        onCancel={() => setDialog(null)}
      >
        <p>
          Their dishes stay in this household, and they can't copy them afterwards. It's better to
          ask them to leave on their own, so they can take a copy.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog?.kind === 'transfer'}
        title={dialog?.kind === 'transfer' ? `Make ${dialog.member.displayName} the owner?` : ''}
        confirmLabel={busy === 'dialog' ? 'Transferring…' : 'Make owner'}
        busy={busy === 'dialog'}
        onConfirm={() => void confirm()}
        onCancel={() => setDialog(null)}
      >
        <p>
          You become a member. Only the owner can rename the household, manage the invite code and
          remove people.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog?.kind === 'regenerate'}
        title="Get a new code?"
        confirmLabel={busy === 'invite' ? 'Creating…' : 'New code'}
        busy={busy === 'invite'}
        onConfirm={() => void confirm()}
        onCancel={() => setDialog(null)}
      >
        <p>The current code stops working right away.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog?.kind === 'leave'}
        title={`Leave ${household.name}?`}
        confirmLabel={busy === 'dialog' ? 'Leaving…' : 'Leave'}
        danger
        busy={busy === 'dialog'}
        onConfirm={() => void confirm()}
        onCancel={() => setDialog(null)}
      >
        <p>You go back to your own household. Your dishes stay here, with your name on them.</p>
        <label className="mt-4 flex min-h-11 items-start gap-3 text-stone-800">
          <input
            type="checkbox"
            checked={copyDishes}
            onChange={(e) => setCopyDishes(e.target.checked)}
            className="mt-1 size-5 accent-green-700"
          />
          <span>
            <span className="block font-medium">Take a copy of my dishes</span>
            <span className="block text-sm text-stone-600">
              Your dishes are also copied into your own household, with their ingredients.
            </span>
          </span>
        </label>
      </ConfirmDialog>
    </>
  );
}
