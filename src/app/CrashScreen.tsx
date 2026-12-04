import { isChunkLoadError } from '../lib/errorMessage';
import { primaryButton, secondaryButton } from './ui/buttons';

/**
 * Shown instead of a crashed screen. A failed screen download usually means a
 * new version was deployed (or the device is offline), so reloading fixes it.
 */
export function CrashScreen({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const chunk = isChunkLoadError(error);
  return (
    <div role="alert" className="mx-auto max-w-md px-6 py-16 text-center">
      <p className="text-lg font-semibold text-stone-900">
        {chunk ? 'This screen could not be loaded' : 'Something went wrong'}
      </p>
      <p className="mt-2 text-stone-600">
        {chunk
          ? 'A new version may be available, or you are offline. Reload to get the latest version.'
          : 'This screen hit an unexpected error. Your saved data is safe.'}
      </p>
      {!chunk && error instanceof Error && (
        <p className="mt-3 text-xs break-words text-stone-500">{error.message}</p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {onRetry && !chunk && (
          <button type="button" onClick={onRetry} className={secondaryButton}>
            Try again
          </button>
        )}
        <button type="button" onClick={() => window.location.reload()} className={primaryButton}>
          Reload
        </button>
      </div>
    </div>
  );
}
