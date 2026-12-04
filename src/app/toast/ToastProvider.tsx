import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { ToastContext, type ToastApi, type ToastTone } from './toastContext';

interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

const DURATION: Record<ToastTone, number> = { success: 3500, info: 4000, error: 8000 };

/** App-wide toasts, shown above the bottom navigation (bottom right on wide screens). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);

  const show = useCallback(
    (text: string, tone: ToastTone = 'info') =>
      setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text, tone })),
    [],
  );
  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (text) => show(text, 'success'),
      failed: (what) => (error) => {
        console.error(what, error);
        show(`${what}. Please try again.`, 'error');
      },
    }),
    [show],
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), DURATION[toast.tone]);
    return () => window.clearTimeout(t);
  }, [toast]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 md:inset-x-auto md:right-6 md:bottom-6"
      >
        {toast && (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex max-w-md items-start gap-3 rounded-xl py-3 pr-2 pl-4 text-sm shadow-lg ${
              toast.tone === 'error' ? 'text-on-accent bg-red-700' : 'text-on-accent bg-stone-900'
            }`}
          >
            <p className="flex-1 py-0.5">
              {toast.tone === 'success' && (
                <span aria-hidden="true" className="mr-1.5">
                  ✓
                </span>
              )}
              {toast.text}
            </p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss"
              title="Dismiss"
              className="-my-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg opacity-80 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none"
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
        )}
      </div>
    </ToastContext.Provider>
  );
}
