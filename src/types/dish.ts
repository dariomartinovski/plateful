import type { Timestamp } from './common';

/** One row inside a dish: an ingredient reference plus optional amount and unit. */
export interface DishLine {
  ingredientId: string;
  amount: number | null;
  unit: string | null;
}

/** users/{uid}/dishes/{dishId} */
export interface Dish {
  id: string;
  title: string;
  /** Photos are not implemented yet; kept so they can be added later. */
  photoUrl?: string | null;
  photoPath?: string | null;
  /** Number of portions the line amounts are written for. */
  servings: number;
  categories: string[];
  notes: string;
  /** How many days before the planned date preparation must start. */
  prepLeadDays: number;
  lines: DishLine[];
  createdAt: Timestamp;
  lastCookedAt: Timestamp | null;
}
