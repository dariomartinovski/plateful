import { defineConfig } from 'vitest/config';

// Firestore security rules tests. They need the emulator: run `npm run test:rules`,
// which starts it (firebase emulators:exec) and runs these tests against it.
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.ts', 'tests/flows/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
