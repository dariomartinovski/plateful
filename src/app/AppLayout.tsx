import { Suspense, useCallback, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';

import { useUid } from '../features/auth/AuthContext';
import { useHouseholdId } from '../features/household/householdContext';
import { HouseholdProvider } from '../features/household/HouseholdProvider';
import { PendingCopyBanner } from '../features/household/PendingCopyBanner';
import { ErrorBoundary } from './ErrorBoundary';
import { NAV_ITEMS } from './navItems';
import { RetryContext } from './retryContext';
import { PendingWritesProvider } from './status/PendingWritesProvider';
import { Spinner } from './ui/Skeleton';

/** The signed-in app: everything inside reads and writes the person's household. */
export function AppLayout() {
  return (
    <HouseholdProvider>
      <Shell />
    </HouseholdProvider>
  );
}

/**
 * Mobile-first shell: a fixed bottom tab bar on small screens, a side
 * navigation column from the md breakpoint up.
 */
function Shell() {
  const uid = useUid();
  const householdId = useHouseholdId();
  const { pathname } = useLocation();
  // "Try again" on a load error remounts the screen, which re-opens its queries.
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  if (!uid || !householdId) return null;

  return (
    <PendingWritesProvider householdId={householdId} uid={uid}>
      <div className="min-h-dvh bg-stone-50 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-stone-900 md:flex">
        <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:border-r md:border-stone-200 md:bg-white">
          <div className="px-6 py-5 text-2xl font-bold tracking-tight text-green-700">Plateful</div>
          <nav aria-label="Main" className="flex flex-col gap-1 px-3">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium transition focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none ${
                    isActive ? 'bg-green-50 text-green-800' : 'text-stone-600 hover:bg-stone-100'
                  }`
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
          <PendingCopyBanner />
          <RetryContext.Provider value={retry}>
            <ErrorBoundary resetKey={pathname}>
              <Suspense fallback={<Spinner />}>
                <Outlet key={attempt} />
              </Suspense>
            </ErrorBoundary>
          </RetryContext.Provider>
        </main>

        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <ul className="grid grid-cols-5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium focus-visible:bg-stone-100 focus-visible:outline-none ${
                      isActive ? 'text-green-700' : 'text-stone-500'
                    }`
                  }
                >
                  {item.icon}
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </PendingWritesProvider>
  );
}
