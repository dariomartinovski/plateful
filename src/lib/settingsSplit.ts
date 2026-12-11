/*
 * Settings live in two documents: the household's shared settings and the
 * person's own display preferences. Pure: no React, no Firebase.
 */
import {
  HOUSEHOLD_SETTING_KEYS,
  PERSONAL_SETTING_KEYS,
  type HouseholdSettings,
  type PersonalSettings,
  type Settings,
} from '../types';

const pick = <K extends string>(data: Record<string, unknown> | undefined, keys: readonly K[]) =>
  Object.fromEntries(
    keys.filter((k) => data !== undefined && data[k] !== undefined).map((k) => [k, data![k]]),
  ) as Partial<Record<K, unknown>>;

/** Splits a change into what goes to the household and what goes to the person (null = nothing). */
export function splitSettingsPatch(patch: Partial<Settings>): {
  household: Partial<HouseholdSettings> | null;
  personal: Partial<PersonalSettings> | null;
} {
  const household = pick(patch, HOUSEHOLD_SETTING_KEYS) as Partial<HouseholdSettings>;
  const personal = pick(patch, PERSONAL_SETTING_KEYS) as Partial<PersonalSettings>;
  return {
    household: Object.keys(household).length > 0 ? household : null,
    personal: Object.keys(personal).length > 0 ? personal : null,
  };
}

/** Raw data for normalizeSettings(): each key only from the document that owns it. */
export function mergeSettingsData(
  household: Record<string, unknown> | undefined,
  personal: Record<string, unknown> | undefined,
): Record<string, unknown> {
  return { ...pick(household, HOUSEHOLD_SETTING_KEYS), ...pick(personal, PERSONAL_SETTING_KEYS) };
}
