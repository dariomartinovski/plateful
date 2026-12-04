import type { ReactNode } from 'react';

export function FullScreenMessage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-stone-50 p-6 text-center text-stone-600">
      <div>{children}</div>
    </div>
  );
}
