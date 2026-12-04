import Select from 'react-select';

import { selectComponents, selectStyles, selectTheme } from '../../app/ui/selectStyles';
import type { Ingredient } from '../../types';

interface Option {
  value: string;
  label: string;
}

interface IngredientMultiSelectProps {
  ingredients: readonly Ingredient[];
  value: readonly string[];
  onChange: (ids: string[]) => void;
  'aria-label': string;
  placeholder?: string;
}

/** Searchable multi-select of existing ingredients (no creating). */
export function IngredientMultiSelect({
  ingredients,
  value,
  onChange,
  placeholder = 'Search ingredients…',
  'aria-label': ariaLabel,
}: IngredientMultiSelectProps) {
  const options = ingredients.map((i) => ({ value: i.id, label: i.name }));
  return (
    <Select<Option, true>
      isMulti
      aria-label={ariaLabel}
      placeholder={placeholder}
      options={options}
      value={options.filter((o) => value.includes(o.value))}
      onChange={(selected) => onChange(selected.map((o) => o.value))}
      closeMenuOnSelect={false}
      noOptionsMessage={() => 'No matching ingredients'}
      theme={selectTheme}
      styles={selectStyles<Option, true>()}
      components={selectComponents}
    />
  );
}
