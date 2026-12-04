import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';

import { exportFileName, toPlainJson } from './exportData';

describe('toPlainJson', () => {
  it('turns timestamps into ISO strings, deeply, and keeps everything else', () => {
    const value = {
      dishes: [
        {
          id: 'd',
          title: 'X',
          createdAt: Timestamp.fromMillis(Date.UTC(2026, 11, 4, 12)),
          lastCookedAt: null,
          lines: [{ amount: 1 }],
        },
      ],
      settings: { slots: ['A'] },
    };
    expect(toPlainJson(value)).toEqual({
      dishes: [
        {
          id: 'd',
          title: 'X',
          createdAt: '2026-12-04T12:00:00.000Z',
          lastCookedAt: null,
          lines: [{ amount: 1 }],
        },
      ],
      settings: { slots: ['A'] },
    });
  });
});

describe('exportFileName', () => {
  it('includes the day', () => {
    expect(exportFileName('2026-12-04')).toBe('plateful-export-2026-12-04.json');
  });
});
