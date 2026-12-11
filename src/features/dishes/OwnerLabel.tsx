import type { Dish } from '../../types';
import { useIsShared } from '../household/householdContext';

/** The dish owner's name, shown only in a household with more than one member. */
export function OwnerLabel({
  dish,
  className = '',
}: {
  dish: Pick<Dish, 'ownerName'>;
  className?: string;
}) {
  const shared = useIsShared();
  if (!shared || !dish.ownerName) return null;
  return (
    <span
      className={`truncate text-xs text-stone-500 ${className}`}
      title={`Owner: ${dish.ownerName}`}
    >
      {dish.ownerName}
    </span>
  );
}
