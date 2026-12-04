import { useRegisterSW } from 'virtual:pwa-register/react';

import { primaryButton } from '../ui/buttons';

const HOUR = 60 * 60 * 1000;

/**
 * Registers the service worker. When a new version has been deployed and
 * downloaded, asks to reload instead of swapping files under a running app.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // An installed app can stay open for days: look for a new version every hour.
      if (registration) setInterval(() => void registration.update(), HOUR);
    },
    onRegisterError(error) {
      console.error('Service worker registration failed', error);
    },
  });

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-[calc(0.5rem+env(safe-area-inset-top))] z-[70] flex justify-center px-4"
    >
      <div className="text-on-accent flex items-center gap-3 rounded-xl bg-stone-900 py-2 pr-2 pl-4 text-sm shadow-lg">
        <p>New version available</p>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className={`${primaryButton} min-h-11 px-3 text-sm`}
        >
          Reload
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          aria-label="Later"
          title="Later"
          className="inline-flex size-11 items-center justify-center rounded-lg opacity-80 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            className="size-4"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
