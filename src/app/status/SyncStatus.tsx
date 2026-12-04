import { SYNC_LABELS } from '../../lib/syncState';
import { useSyncState } from './syncContext';

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

/**
 * Small save/connection indicator for the header. Offline is always spelled
 * out; "Syncing…" and "All changes saved" collapse to an icon on phones.
 */
export function SyncStatus({ className = '' }: { className?: string }) {
  const state = useSyncState();
  const label = SYNC_LABELS[state];

  if (state === 'offline' || state === 'offlinePending') {
    return (
      <span
        role="status"
        title={label}
        className={`inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full bg-amber-100 px-2.5 text-xs font-medium whitespace-nowrap text-amber-900 ${className}`}
      >
        <svg {...iconProps} className="size-4">
          <path d="M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5.1A15 15 0 0 1 22 8.8M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-1.9-1.4M8.5 16.4a5 5 0 0 1 7 0M12 20h.01M3 3l18 18" />
        </svg>
        <span className="hidden sm:inline">{label}</span>
        <span className="sm:hidden">Offline</span>
      </span>
    );
  }

  return (
    <span
      title={label}
      className={`inline-flex min-h-7 shrink-0 items-center gap-1.5 text-xs whitespace-nowrap text-stone-500 ${className}`}
    >
      {state === 'syncing' ? (
        <svg {...iconProps} className="size-4 animate-spin">
          <path d="M21 12a9 9 0 1 1-6.2-8.6" />
        </svg>
      ) : (
        <svg {...iconProps} className="size-4">
          <path d="M17.5 19H7a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 11 4 4 0 0 1 17.5 19Z" />
          <path d="m9.5 14 2 2 3.5-3.5" />
        </svg>
      )}
      <span className="sr-only sm:not-sr-only">{label}</span>
    </span>
  );
}
