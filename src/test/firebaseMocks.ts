import { vi } from 'vitest';

/**
 * Shared spies for component tests. Tests call vi.mock() for
 * 'firebase/firestore' and '../../lib/paths' (see the test files), so no real
 * Firebase connection is made and writes can be asserted on.
 */
export const firestoreMocks = {
  setDoc: vi.fn<(...args: unknown[]) => Promise<void>>(() => Promise.resolve()),
  nextId: 'new-ingredient-id',
};
