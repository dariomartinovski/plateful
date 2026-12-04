import { toIsoDate } from '../../lib/dates';
import type { Dish, IsoDate } from '../../types';

/** The dish's last cooked day as "YYYY-MM-DD", or null if never cooked. */
export function lastCookedDay(dish: Pick<Dish, 'lastCookedAt'>): IsoDate | null {
  return dish.lastCookedAt ? toIsoDate(dish.lastCookedAt.toDate()) : null;
}
