import { describeError } from '../../lib/errorMessage';
import { useRetry } from '../retryContext';
import { secondaryButton } from './buttons';

/** "Could not load …" with a readable reason, the technical detail, and Try again. */
export function LoadError({ what, error }: { what: string; error: unknown }) {
  const retry = useRetry();
  const detail = error instanceof Error ? error.message : null;
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
      <p className="font-semibold">Could not load {what}</p>
      <p className="mt-1 text-sm">{describeError(error)}</p>
      {detail && (
        <details className="mt-2 text-xs text-red-800">
          <summary className="cursor-pointer">Details</summary>
          <p className="mt-1 break-words">{detail}</p>
        </details>
      )}
      <button type="button" onClick={retry} className={`${secondaryButton} mt-3`}>
        Try again
      </button>
    </div>
  );
}
