import { createContext, useContext } from 'react';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastApi {
  /** Shows a short message; a newer one replaces it. */
  show: (text: string, tone?: ToastTone) => void;
  success: (text: string) => void;
  /**
   * An error handler for a failed write: logs it and shows "<what>. Please try again."
   * Use as `.catch(toast.failed('Could not save the dish'))`.
   */
  failed: (what: string) => (error: unknown) => void;
}

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}
