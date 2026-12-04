import { Navigate, Outlet, useLocation } from 'react-router';

import { FullScreenMessage } from '../../app/FullScreenMessage';
import { Spinner } from '../../app/ui/Skeleton';
import { useAuth } from './AuthContext';

/** Route guard: renders child routes when signed in, otherwise redirects to /signin. */
export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading)
    return (
      <FullScreenMessage>
        <Spinner />
      </FullScreenMessage>
    );
  if (!user) return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
