import { Link } from 'react-router';

import type { Reminder } from '../../lib/reminders';
import { useUid } from '../auth/AuthContext';
import { saveRangeChoice } from './rangeStorage';
import { useReminder } from './useReminder';

/**
 * "Prep today for: …" and "Buy for tomorrow: N items". Hidden when there is
 * nothing to show; can be dismissed for the rest of the day.
 */
export function ReminderBanner({ showLink = true }: { showLink?: boolean }) {
  const uid = useUid();
  const { reminder, dismiss } = useReminder();
  if (!reminder || !uid) return null;
  return (
    <ReminderBannerView
      reminder={reminder}
      onDismiss={dismiss}
      onOpenList={showLink ? () => saveRangeChoice(uid, { preset: 'tomorrow' }) : undefined}
    />
  );
}

interface ReminderBannerViewProps {
  reminder: Reminder;
  onDismiss: () => void;
  /** When given, shows an "Open list" link (switching the list to Tomorrow). */
  onOpenList?: () => void;
}

export function ReminderBannerView({ reminder, onDismiss, onOpenList }: ReminderBannerViewProps) {
  const { prepToday, buyTomorrowCount } = reminder;
  return (
    <aside
      aria-label="Reminder"
      className="mx-4 mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950 md:mx-8"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mt-0.5 size-5 shrink-0 text-amber-700"
        aria-hidden="true"
      >
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        {prepToday.length > 0 && (
          <p>
            <span className="font-semibold">Prep today for:</span> {prepToday.join(', ')}
          </p>
        )}
        {buyTomorrowCount > 0 && (
          <p>
            <span className="font-semibold">Buy for tomorrow:</span> {buyTomorrowCount}{' '}
            {buyTomorrowCount === 1 ? 'item' : 'items'}
            {onOpenList && (
              <>
                {' · '}
                <Link
                  to="/shopping"
                  onClick={onOpenList}
                  className="font-medium underline underline-offset-2"
                >
                  Open list
                </Link>
              </>
            )}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss reminder for today"
        title="Dismiss for today"
        className="-m-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-amber-800 hover:bg-amber-100 focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:outline-none"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          className="size-5"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </aside>
  );
}
