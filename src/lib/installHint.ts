/*
 * When to show the "Install Plateful" hint. Pure: no React, no browser globals.
 */

/** Safari on iPhone/iPad (where installing is a manual "Add to Home Screen"). */
export function isIosSafari(userAgent: string, maxTouchPoints: number): boolean {
  const iPhoneOrIPad = /iPhone|iPad|iPod/.test(userAgent);
  // iPadOS 13+ asks for the desktop site and reports a Mac; it has a touch screen.
  const iPadAsMac = /Macintosh/.test(userAgent) && maxTouchPoints > 1;
  // Other iOS browsers (Chrome, Firefox, Edge…) mark themselves in the user agent.
  const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(userAgent);
  return (iPhoneOrIPad || iPadAsMac) && /Safari/.test(userAgent) && !otherBrowser;
}

export type InstallHintKind = 'prompt' | 'ios' | null;

export function installHintKind(input: {
  /** Already running as an installed app. */
  standalone: boolean;
  dismissed: boolean;
  /** The browser fired beforeinstallprompt. */
  canPrompt: boolean;
  iosSafari: boolean;
}): InstallHintKind {
  if (input.standalone || input.dismissed) return null;
  if (input.canPrompt) return 'prompt';
  if (input.iosSafari) return 'ios';
  return null;
}
