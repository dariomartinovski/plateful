import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new version waits until the user taps "Reload" (see UpdatePrompt).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.ico', 'icon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Plateful',
        short_name: 'Plateful',
        description: 'Plan your meals. Know what to buy.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#fafaf9',
        background_color: '#fafaf9',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache the app shell only. Firestore data is NOT cached here:
        // Firestore's own offline persistence (IndexedDB) handles it.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        navigateFallback: '/index.html',
        // Firebase Auth's sign-in helper pages must always come from the network.
        navigateFallbackDenylist: [/^\/__\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    // Firestore with offline persistence is ~500 kB on its own.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        // Stable vendor chunks: an app update doesn't re-download the libraries.
        codeSplitting: {
          groups: [
            // Firebase app + Auth (and shared @firebase/util) first, so the sign-in
            // screen doesn't download Firestore; Firestore gets its own chunk.
            {
              name: 'firebase',
              test: /node_modules[\\/](@firebase[\\/](?!firestore|webchannel-wrapper)|firebase[\\/](?!firestore))/,
              priority: 2,
            },
            {
              name: 'firestore',
              test: /node_modules[\\/](@firebase[\\/](firestore|webchannel-wrapper)|firebase[\\/]firestore)[\\/]/,
              priority: 1,
            },
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
            },
            { name: 'ui-libs', test: /node_modules[\\/](react-select|@emotion|@dnd-kit|date-fns)/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // A zone with daylight saving time, so date tests catch time zone bugs.
    env: { TZ: 'Europe/Skopje' },
  },
});
