/*
 * Amounts and units. Pure functions: no React, no Firebase.
 * Units are only ever compared, never converted (g and kg stay separate).
 */

export interface AmountGroup {
  amount: number;
  /** Normalised unit (trimmed, lower-case), or null for "no unit". */
  unit: string | null;
}

/** Scales an amount written for `baseServings` to `plannedServings`. */
export function scaleAmount(amount: number, plannedServings: number, baseServings: number): number {
  if (!(baseServings > 0) || !Number.isFinite(plannedServings)) return amount;
  return (amount * plannedServings) / baseServings;
}

/** Trimmed and lower-cased; empty or missing means no unit (null). */
export function normalizeUnit(unit: string | null | undefined): string | null {
  const u = unit?.trim().toLowerCase();
  return u ? u : null;
}

/** Rounds to at most 2 decimals (2.005 -> 2.01) and never returns -0. */
export function roundAmount(value: number): number {
  const sign = value < 0 ? -1 : 1;
  const rounded = (sign * Math.round((Math.abs(value) + Number.EPSILON) * 100)) / 100;
  return rounded || 0;
}

/** Removes floating point noise from sums (0.1 + 0.2 -> 0.3) without visible rounding. */
const clean = (value: number) => Math.round(value * 1e9) / 1e9;

/**
 * Sums amounts per unit. Only identical units (after normalising) are added;
 * different units stay as separate groups, in the order first seen.
 */
export function sumByUnit(
  parts: readonly { amount: number; unit: string | null | undefined }[],
): AmountGroup[] {
  const groups = new Map<string | null, number>();
  for (const { amount, unit } of parts) {
    const key = normalizeUnit(unit);
    groups.set(key, (groups.get(key) ?? 0) + amount);
  }
  return [...groups].map(([unit, amount]) => ({ amount: clean(amount), unit }));
}

/** "200 g", "1.5 cup", "3": at most 2 decimals, trailing zeros dropped. */
export function formatAmount(amount: number, unit: string | null | undefined): string {
  const number = String(roundAmount(amount));
  const u = unit?.trim();
  return u ? `${number} ${u}` : number;
}
