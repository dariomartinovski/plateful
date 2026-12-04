import type { DishLine } from '../../types';

const amountFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

/** "200 g", "3", "1.5 cup" or "" when the line has no amount or unit. */
export function formatQuantity(line: Pick<DishLine, 'amount' | 'unit'>): string {
  return [line.amount === null ? '' : amountFormat.format(line.amount), line.unit ?? '']
    .filter(Boolean)
    .join(' ');
}
