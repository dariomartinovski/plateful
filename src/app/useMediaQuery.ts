import { useSyncExternalStore } from 'react';

/** True while the CSS media query matches; re-renders when it changes. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
  );
}

/** Matches Tailwind's lg breakpoint: the planner shows the full week grid from here. */
export const WIDE_SCREEN = '(min-width: 1024px)';
