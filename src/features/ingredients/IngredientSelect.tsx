import { useMemo, useState } from 'react';
import CreatableSelect from 'react-select/creatable';

import { selectComponents, selectStyles, selectTheme } from '../../app/ui/selectStyles';
import type { Ingredient } from '../../types';
import { ensureIngredient } from './ingredientsApi';
import { findIngredientByName, normalizeName } from './ingredientNames';
import { useHouseholdId } from '../household/householdContext';

interface Option {
  value: string;
  label: string;
}

interface IngredientSelectProps {
  ingredients: readonly Ingredient[];
  value: string | null;
  onChange: (ingredientId: string | null) => void;
  inputId?: string;
  'aria-label'?: string;
  invalid?: boolean;
}

/**
 * Search-or-create ingredient picker. Typing filters existing ingredients
 * (case-insensitive); when nothing has that name, "Add <text>" creates the
 * ingredient in Firestore and selects it straight away. A name that differs
 * only by case or whitespace selects the existing ingredient instead.
 */
export function IngredientSelect({
  ingredients,
  value,
  onChange,
  inputId,
  invalid = false,
  'aria-label': ariaLabel = 'Ingredient',
}: IngredientSelectProps) {
  const hid = useHouseholdId();
  // Ingredients created here, shown until the live list includes them.
  const [created, setCreated] = useState<Ingredient[]>([]);

  const known = useMemo(() => {
    const ids = new Set(ingredients.map((i) => i.id));
    return [...ingredients, ...created.filter((i) => !ids.has(i.id))];
  }, [ingredients, created]);

  const options = useMemo<Option[]>(
    () => known.map((i) => ({ value: i.id, label: i.name })),
    [known],
  );
  const selected = value
    ? (options.find((o) => o.value === value) ?? { value, label: 'Unknown ingredient' })
    : null;

  function handleCreate(text: string) {
    const name = text.trim();
    if (!name || !hid) return;
    const { id, created: isNew } = ensureIngredient(hid, name, known);
    if (isNew) {
      setCreated((prev) => [
        ...prev,
        { id, name, nameLower: normalizeName(name), isStaple: false, inPantry: false },
      ]);
    }
    onChange(id);
  }

  return (
    <CreatableSelect<Option, false>
      inputId={inputId}
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      placeholder="Search or add…"
      options={options}
      value={selected}
      onChange={(option) => onChange(option?.value ?? null)}
      onCreateOption={handleCreate}
      isValidNewOption={(input) => Boolean(input.trim()) && !findIngredientByName(known, input)}
      formatCreateLabel={(input) => `Add "${input.trim()}"`}
      noOptionsMessage={() => 'Type to add an ingredient'}
      isClearable
      theme={selectTheme}
      styles={selectStyles<Option>(invalid)}
      components={selectComponents}
    />
  );
}
