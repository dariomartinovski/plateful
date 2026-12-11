import { describe, expect, it } from 'vitest';

import {
  INVITE_ALPHABET,
  formatCode,
  generateInviteCode,
  isInviteCode,
  normalizeCode,
} from './inviteCode';

/** A random source that returns the given bytes, cycling. */
const bytes =
  (...values: number[]) =>
  (n: number) =>
    Uint8Array.from({ length: n }, (_, i) => values[i % values.length] ?? 0);

describe('generateInviteCode', () => {
  it('makes 8 characters from the 32-symbol alphabet', () => {
    expect(INVITE_ALPHABET).toBe('ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
    expect(generateInviteCode(bytes(0, 1, 2, 3, 4, 5, 6, 7))).toBe('ABCDEFGH');
    expect(generateInviteCode(bytes(31))).toBe('99999999');
  });

  it('maps every byte evenly (256 is a multiple of 32)', () => {
    expect(generateInviteCode(bytes(32, 33, 255))).toBe(generateInviteCode(bytes(0, 1, 31)));
  });

  it('uses crypto.getRandomValues by default and never look-alike characters', () => {
    for (let i = 0; i < 50; i++) {
      const code = generateInviteCode();
      expect(isInviteCode(code)).toBe(true);
      expect(code).not.toMatch(/[IO01]/);
    }
  });
});

describe('formatCode', () => {
  it('shows the code in two groups of four', () => {
    expect(formatCode('K7M29QXP')).toBe('K7M2-9QXP');
  });
  it('leaves anything else as it is', () => {
    expect(formatCode('ABC')).toBe('ABC');
  });
});

describe('normalizeCode', () => {
  it('upper-cases and removes spaces and dashes', () => {
    expect(normalizeCode('k7m2-9qxp')).toBe('K7M29QXP');
    expect(normalizeCode(' K7M2 9QXP ')).toBe('K7M29QXP');
    expect(normalizeCode('k7m2 - 9qxp')).toBe('K7M29QXP');
  });
});

describe('isInviteCode', () => {
  it('accepts only 8 characters from the alphabet', () => {
    expect(isInviteCode('K7M29QXP')).toBe(true);
    expect(isInviteCode('K7M29QX0')).toBe(false);
    expect(isInviteCode('K7M29QX')).toBe(false);
    expect(isInviteCode('k7m29qxp')).toBe(false);
  });
});
