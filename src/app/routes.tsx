import { Navigate, type RouteObject } from 'react-router';

import { RequireAuth } from '../features/auth/RequireAuth';
import { SignInPage } from '../features/auth/SignInPage';
import {
  DishDetailPage,
  DishesPage,
  DishFormPage,
  HouseholdPage,
  IngredientsPage,
  JoinHouseholdPage,
  LazyAppLayout,
  PantryPage,
  PlannerPage,
  RouteError,
  SettingsPage,
  ShoppingPage,
} from './pages';

export const routes: RouteObject[] = [
  { path: '/signin', element: <SignInPage />, errorElement: <RouteError /> },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [
      {
        element: <LazyAppLayout />,
        children: [
          { index: true, element: <Navigate to="/dishes" replace /> },
          { path: 'dishes', element: <DishesPage /> },
          { path: 'dishes/new', element: <DishFormPage /> },
          { path: 'dishes/:id', element: <DishDetailPage /> },
          { path: 'dishes/:id/edit', element: <DishFormPage /> },
          { path: 'ingredients', element: <IngredientsPage /> },
          { path: 'planner', element: <PlannerPage /> },
          { path: 'shopping', element: <ShoppingPage /> },
          { path: 'pantry', element: <PantryPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'settings/household', element: <HouseholdPage /> },
          { path: 'settings/join', element: <JoinHouseholdPage /> },
          { path: '*', element: <Navigate to="/dishes" replace /> },
        ],
      },
    ],
  },
];
