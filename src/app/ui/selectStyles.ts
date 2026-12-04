import type { GroupBase, StylesConfig, ThemeConfig } from 'react-select';

import { ClearIndicator, DropdownIndicator, MultiValueRemove } from './SelectParts';

/** Built-in icon controls with tooltips; pass as `components` to every select. */
export const selectComponents = { ClearIndicator, DropdownIndicator, MultiValueRemove };

// CSS variables (not hex) so the selects follow the app palette, including dark mode.
const c = (name: string) => `var(--color-${name})`;

/** Green accent, app neutrals and slightly rounder corners for every react-select. */
export const selectTheme: ThemeConfig = (theme) => ({
  ...theme,
  borderRadius: 8,
  colors: {
    ...theme.colors,
    primary: c('green-700'),
    primary75: c('green-400'),
    primary50: c('green-200'),
    primary25: c('green-50'),
    danger: c('red-700'),
    dangerLight: c('red-50'),
    neutral0: c('white'),
    neutral5: c('stone-50'),
    neutral10: c('stone-100'),
    neutral20: c('stone-300'),
    neutral30: c('stone-400'),
    neutral40: c('stone-500'),
    neutral50: c('stone-500'),
    neutral60: c('stone-600'),
    neutral70: c('stone-700'),
    neutral80: c('stone-900'),
    neutral90: c('stone-950'),
  },
});

/** Shared react-select styles: 44 px tap targets and a red border when invalid. */
export function selectStyles<Option, IsMulti extends boolean = false>(
  invalid = false,
): StylesConfig<Option, IsMulti, GroupBase<Option>> {
  const accent = invalid ? c('red-700') : c('green-700');
  return {
    control: (base, state) => ({
      ...base,
      minHeight: 44,
      borderColor: invalid || state.isFocused ? accent : c('stone-300'),
      boxShadow: state.isFocused ? `0 0 0 1px ${accent}` : 'none',
      '&:hover': { borderColor: invalid ? accent : c('stone-400') },
    }),
    menu: (base) => ({ ...base, zIndex: 30 }),
    option: (base) => ({ ...base, minHeight: 40, display: 'flex', alignItems: 'center' }),
    multiValue: (base) => ({ ...base, backgroundColor: c('green-50'), borderRadius: 999 }),
    multiValueLabel: (base) => ({ ...base, color: c('green-800'), paddingLeft: 8 }),
    multiValueRemove: (base) => ({ ...base, borderRadius: 999, color: c('green-800') }),
  };
}
