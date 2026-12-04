import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { primaryButton } from './buttons';

interface EmptyStateProps {
  title: string;
  children?: ReactNode;
  /** The clear next step, as a link button. */
  action?: { to: string; label: string };
}

/** A friendly "nothing here yet" with one obvious next step. */
export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="mx-auto max-w-sm py-12 text-center">
      <p className="text-lg font-medium text-stone-900">{title}</p>
      {children && <p className="mt-1 text-stone-600">{children}</p>}
      {action && (
        <Link to={action.to} className={`${primaryButton} mt-5`}>
          {action.label}
        </Link>
      )}
    </div>
  );
}
