import { lazy, Suspense } from 'react';
import { useRouteError } from 'react-router';

import { CrashScreen } from './CrashScreen';
import { FullScreenMessage } from './FullScreenMessage';
import { Spinner } from './ui/Skeleton';

// Each screen is its own chunk, downloaded the first time it is opened (and
// precached by the service worker, so it also opens offline).
export const DishesPage = lazy(() =>
  import('../features/dishes/DishesPage').then((m) => ({ default: m.DishesPage })),
);
export const DishDetailPage = lazy(() =>
  import('../features/dishes/DishDetailPage').then((m) => ({ default: m.DishDetailPage })),
);
export const DishFormPage = lazy(() =>
  import('../features/dishes/DishFormPage').then((m) => ({ default: m.DishFormPage })),
);
export const IngredientsPage = lazy(() =>
  import('../features/ingredients/IngredientsPage').then((m) => ({ default: m.IngredientsPage })),
);
export const PlannerPage = lazy(() =>
  import('../features/planner/PlannerPage').then((m) => ({ default: m.PlannerPage })),
);
export const ShoppingPage = lazy(() =>
  import('../features/shopping/ShoppingPage').then((m) => ({ default: m.ShoppingPage })),
);
export const PantryPage = lazy(() =>
  import('../features/pantry/PantryPage').then((m) => ({ default: m.PantryPage })),
);
export const SettingsPage = lazy(() =>
  import('../features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

export const HouseholdPage = lazy(() =>
  import('../features/household/HouseholdPage').then((m) => ({ default: m.HouseholdPage })),
);
export const JoinHouseholdPage = lazy(() =>
  import('../features/household/JoinHouseholdPage').then((m) => ({
    default: m.JoinHouseholdPage,
  })),
);

export function RouteError() {
  return <CrashScreen error={useRouteError()} />;
}

const AppLayout = lazy(() => import('./AppLayout').then((m) => ({ default: m.AppLayout })));

/** The signed-in shell, loaded (with Firestore) only after sign-in. */
export function LazyAppLayout() {
  return (
    <Suspense
      fallback={
        <FullScreenMessage>
          <Spinner />
        </FullScreenMessage>
      }
    >
      <AppLayout />
    </Suspense>
  );
}
