/*
 * Invite codes: 8 characters from a 32-symbol alphabet without look-alikes
 * (no I, O, 0, 1), about 10^12 combinations. Pure; the random source is
 * injected for tests and is crypto.getRandomValues in the app.
 */

export const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const INVITE_CODE_LENGTH = 8;

export type RandomBytes = (length: number) => Uint8Array;

const cryptoBytes: RandomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));

/** A new random code. 256 is a multiple of 32, so `byte % 32` is unbiased. */
export function generateInviteCode(randomBytes: RandomBytes = cryptoBytes): string {
  return Array.from(randomBytes(INVITE_CODE_LENGTH), (b) => INVITE_ALPHABET[b % 32]).join('');
}

/** For display: K7M29QXP → K7M2-9QXP. */
export function formatCode(code: string): string {
  return code.length === INVITE_CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** What the person typed → the stored form: upper case, no spaces or dashes. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]+/g, '');
}

const CODE_PATTERN = new RegExp(`^[${INVITE_ALPHABET}]{${INVITE_CODE_LENGTH}}$`);

/** Same check as the security rules. */
export function isInviteCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}
