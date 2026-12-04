import { useSyncExternalStore } from 'react';

/** Chrome/Edge/Android's install event (not in the TypeScript DOM types). */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/**
 * Call once at startup: the browser may fire beforeinstallprompt before any
 * component is mounted, so the event is kept here until it is used.
 */
export function listenForInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // We show our own, smaller hint.
    deferred = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The pending install prompt, or null when the browser has not offered one. */
export function useInstallPrompt() {
  const event = useSyncExternalStore(subscribe, () => deferred);
  const justInstalled = useSyncExternalStore(subscribe, () => installed);
  async function install() {
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    deferred = null; // A prompt can only be used once.
    notify();
  }
  return { canPrompt: event !== null, install, justInstalled };
}

/** Running as an installed app (Home Screen / app window). */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
