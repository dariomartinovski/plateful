/*
 * Readable error messages. Pure: no React, no Firebase imports (errors are
 * matched by their `code`).
 */

const MESSAGES: Record<string, string> = {
  'permission-denied': "You don't have access to this data. Sign out and sign in again to fix it.",
  unauthenticated: 'Your session has ended. Please sign in again.',
  unavailable: "Can't reach the server. Check your connection and try again.",
  'deadline-exceeded': 'The server took too long to answer. Try again.',
  'resource-exhausted': "Today's free database quota is used up. Try again tomorrow.",
};

const codeOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : null;

/** A short, user-facing sentence for an error (e.g. a FirestoreError). */
export function describeError(error: unknown): string {
  const code = codeOf(error);
  return (code && MESSAGES[code]) ?? 'Something went wrong.';
}

/** A lazily loaded screen failed to download (old version after a deploy, or offline). */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk/i.test(
    message,
  );
}
