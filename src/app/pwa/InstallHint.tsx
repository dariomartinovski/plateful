import { useState } from 'react';

import { installHintKind, isIosSafari } from '../../lib/installHint';
import { primaryButton } from '../ui/buttons';
import { isStandalone, useInstallPrompt } from './installPrompt';

const DISMISSED_KEY = 'plateful:install-hint-dismissed';

function readDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * "Install Plateful": a button where the browser supports installing
 * (Chrome, Edge, Android), or Add to Home Screen steps on iPhone/iPad Safari.
 * Dismissible; `always` ignores an earlier dismissal (used in Settings).
 */
export function InstallHint({ always = false }: { always?: boolean }) {
  const { canPrompt, install, justInstalled } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(readDismissed);
  const kind = installHintKind({
    standalone: justInstalled || isStandalone(),
    dismissed: !always && dismissed,
    canPrompt,
    iosSafari: isIosSafari(navigator.userAgent, navigator.maxTouchPoints),
  });
  if (!kind) return null;

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Private mode: the hint just comes back next time.
    }
  }

  return (
    <aside
      aria-label="Install Plateful"
      className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900"
    >
      <img
        src="/pwa-64x64.png"
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-lg"
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Install Plateful</p>
        {kind === 'prompt' ? (
          <>
            <p className="mt-0.5">Open it from your home screen and use it offline.</p>
            <button
              type="button"
              onClick={() => void install()}
              className={`${primaryButton} mt-2 min-h-11 px-3 text-sm`}
            >
              Install
            </button>
          </>
        ) : (
          <p className="mt-0.5">
            Tap{' '}
            <span className="inline-flex items-baseline gap-0.5 font-medium">
              Share
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4 self-center"
                aria-hidden="true"
              >
                <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
              </svg>
            </span>{' '}
            in Safari, then <span className="font-medium">Add to Home Screen</span>.
          </p>
        )}
      </div>
      {!always && (
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install hint"
          title="Dismiss"
          className="-mt-1 -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-green-800 hover:bg-green-100 focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none"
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
      )}
    </aside>
  );
}
