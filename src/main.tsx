import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { ConfigError } from './app/ConfigError';
import { listenForInstallPrompt } from './app/pwa/installPrompt';
import './index.css';
import { missingEnvVars } from './lib/env';

// Before anything renders: the browser may offer installing right away.
listenForInstallPrompt();

const root = createRoot(document.getElementById('root')!);

if (missingEnvVars.length > 0) {
  root.render(<ConfigError missing={missingEnvVars} />);
} else {
  // Loaded lazily so Firebase is only initialised once the config is known to be present.
  const { default: App } = await import('./app/App');
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
