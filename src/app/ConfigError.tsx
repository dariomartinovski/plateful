import { FullScreenMessage } from './FullScreenMessage';

/** Shown instead of the app when .env.local is not filled in. */
export function ConfigError({ missing }: { missing: string[] }) {
  return (
    <FullScreenMessage>
      <h1 className="text-lg font-semibold text-stone-900">Firebase is not configured</h1>
      <p className="mt-2">Copy .env.example to .env.local, fill in these values and restart:</p>
      <ul className="mt-3 font-mono text-sm">
        {missing.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </FullScreenMessage>
  );
}
