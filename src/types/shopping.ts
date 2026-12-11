import type { IsoDate } from './common';

/** households/{householdId}/checks/{checkId}: "got it" state of one ingredient for one range. */
export interface ShoppingCheck {
  id: string;
  ingredientId: string;
  rangeStart: IsoDate;
  rangeEnd: IsoDate;
  checked: boolean;
}
