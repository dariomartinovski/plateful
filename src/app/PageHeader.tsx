import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { SyncStatus } from './status/SyncStatus';

interface PageHeaderProps {
  title: string;
  /** Shows a back arrow linking here. */
  back?: string;
  children?: ReactNode;
  /** Optional second row, e.g. week navigation. */
  toolbar?: ReactNode;
}

export function PageHeader({ title, back, children, toolbar }: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-[5] border-b border-stone-200 bg-stone-50/95 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 backdrop-blur md:px-8 md:py-4">
      <div className="flex min-h-11 items-center gap-2">
        {back && (
          <Link
            to={back}
            aria-label="Back"
            title="Back"
            className="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-6"
              aria-hidden="true"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </Link>
        )}
        <h1 className="min-w-0 truncate text-xl font-semibold md:text-2xl">{title}</h1>
        <SyncStatus className="mr-auto" />
        {children}
      </div>
      {toolbar && <div className="mt-2">{toolbar}</div>}
    </header>
  );
}
