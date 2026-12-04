import { createBrowserRouter, RouterProvider } from 'react-router';

import { AuthProvider } from '../features/auth/AuthProvider';
import { ErrorBoundary } from './ErrorBoundary';
import { UpdatePrompt } from './pwa/UpdatePrompt';
import { routes } from './routes';
import { ToastProvider } from './toast/ToastProvider';

const router = createBrowserRouter(routes);

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
        <UpdatePrompt />
      </ToastProvider>
    </ErrorBoundary>
  );
}
