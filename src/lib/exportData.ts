/*
 * Data export. Pure functions: no React, no Firebase (timestamps are
 * recognised by their toDate() method).
 */
import type { IsoDate } from '../types';

const isTimestampLike = (v: unknown): v is { toDate: () => Date } =>
  typeof v === 'object' && v !== null && typeof (v as { toDate?: unknown }).toDate === 'function';

/** Deep copy with timestamps turned into ISO strings, ready for JSON.stringify. */
export function toPlainJson(value: unknown): unknown {
  if (isTimestampLike(value)) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(toPlainJson);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toPlainJson(v)]));
  return value;
}

export const exportFileName = (today: IsoDate) => `plateful-export-${today}.json`;
