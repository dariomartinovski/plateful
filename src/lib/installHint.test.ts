import { describe, expect, it } from 'vitest';

import { installHintKind, isIosSafari } from './installHint';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

describe('isIosSafari', () => {
  it('detects Safari on iPhone and iPad', () => {
    expect(isIosSafari(IPHONE_SAFARI, 5)).toBe(true);
    // iPadOS reports a Mac user agent; touch points give it away.
    expect(isIosSafari(MAC_SAFARI, 5)).toBe(true);
  });
  it('ignores other browsers', () => {
    expect(isIosSafari(IPHONE_CHROME, 5)).toBe(false);
    expect(isIosSafari(ANDROID_CHROME, 5)).toBe(false);
    expect(isIosSafari(MAC_SAFARI, 0)).toBe(false);
  });
});

describe('installHintKind', () => {
  const base = { standalone: false, dismissed: false, canPrompt: false, iosSafari: false };

  it('offers the install button when the browser can prompt', () => {
    expect(installHintKind({ ...base, canPrompt: true })).toBe('prompt');
  });
  it('shows Add to Home Screen steps on iOS Safari', () => {
    expect(installHintKind({ ...base, iosSafari: true })).toBe('ios');
  });
  it('shows nothing when installed, dismissed or unsupported', () => {
    expect(installHintKind({ ...base, canPrompt: true, standalone: true })).toBeNull();
    expect(installHintKind({ ...base, iosSafari: true, dismissed: true })).toBeNull();
    expect(installHintKind(base)).toBeNull();
  });
});
