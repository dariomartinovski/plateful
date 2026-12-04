import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import type { DropdownIndicatorProps, StylesConfig } from 'react-select';
import CreatableSelect from 'react-select/creatable';

import { iconButton, primaryButton, secondaryButton } from '../../app/ui/buttons';
import { DropdownIndicator } from '../../app/ui/SelectParts';
import { selectComponents, selectStyles, selectTheme } from '../../app/ui/selectStyles';
import type { Ingredient } from '../../types';
import { IngredientSelect } from '../ingredients/IngredientSelect';
import {
  duplicateIngredientIds,
  emptyLine,
  formToDish,
  hasErrors,
  UNIT_SUGGESTIONS,
  validateDishForm,
  type DishFormData,
  type DishFormErrors,
  type DishFormValues,
  type LineDraft,
} from './dishForm';

interface Option {
  value: string;
  label: string;
}

const toOption = (value: string): Option => ({ value, label: value });

/** The unit box is narrow on phones: tighter icons, and the arrow gives way to × once a unit is set. */
const unitStyles: StylesConfig<Option, false> = {
  ...selectStyles<Option>(),
  valueContainer: (base) => ({ ...base, paddingLeft: 10, paddingRight: 2 }),
  dropdownIndicator: (base) => ({ ...base, padding: 6 }),
  clearIndicator: (base) => ({ ...base, padding: 6 }),
};
function UnitDropdownIndicator(props: DropdownIndicatorProps<Option, false>) {
  return props.hasValue ? null : <DropdownIndicator {...props} />;
}
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

interface DishEditorProps {
  initialValues: DishFormValues;
  ingredients: readonly Ingredient[];
  categorySuggestions: readonly string[];
  submitLabel: string;
  /** Called with valid, cleaned-up dish data. May return a promise; Save stays disabled until it settles. */
  onSubmit: (data: DishFormData) => void | Promise<void>;
  onCancel: () => void;
}

type Field = 'title' | 'servings' | 'prepLeadDays';

function firstError(errors: DishFormErrors): string | undefined {
  const line = Object.values(errors.lines)[0];
  return errors.title ?? errors.servings ?? errors.prepLeadDays ?? line?.ingredient ?? line?.amount;
}

/** Form for creating and editing a dish. Knows nothing about Firestore or routing. */
export function DishEditor({
  initialValues,
  ingredients,
  categorySuggestions,
  submitLabel,
  onSubmit,
  onCancel,
}: DishEditorProps) {
  const id = useId();
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const errors = useMemo(() => validateDishForm(values), [values]);
  const invalid = hasErrors(errors);
  const duplicates = useMemo(() => duplicateIngredientIds(values.lines), [values.lines]);

  const touch = (name: string) =>
    setTouched((prev) => (prev.has(name) ? prev : new Set(prev).add(name)));
  const shown = (name: string, message: string | undefined) =>
    touched.has(name) ? message : undefined;

  function setField(name: Field | 'notes', value: string) {
    setValues((v) => ({ ...v, [name]: value }));
    touch(name);
  }

  function updateLine(key: string, patch: Partial<LineDraft>) {
    setValues((v) => ({
      ...v,
      lines: v.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    }));
    touch(`line:${key}`);
  }

  function addLine() {
    setValues((v) => ({ ...v, lines: [...v.lines, emptyLine()] }));
  }

  function removeLine(key: string) {
    setValues((v) => ({ ...v, lines: v.lines.filter((line) => line.key !== key) }));
  }

  function moveLine(index: number, delta: -1 | 1) {
    setValues((v) => {
      const target = index + delta;
      if (target < 0 || target >= v.lines.length) return v;
      const lines = [...v.lines];
      [lines[index], lines[target]] = [lines[target]!, lines[index]!];
      return { ...v, lines };
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (invalid || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSubmit(formToDish(values));
    } catch (error) {
      console.error('Could not save dish', error);
      setSaveError('Could not save the dish. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const categoryOptions = useMemo(() => categorySuggestions.map(toOption), [categorySuggestions]);
  const hint = saveError ?? firstError(errors);

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-full flex-col">
      <div className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-6 md:px-8">
        <Field label="Title" htmlFor={`${id}-title`} error={shown('title', errors.title)}>
          <input
            id={`${id}-title`}
            value={values.title}
            onChange={(e) => setField('title', e.target.value)}
            onBlur={() => touch('title')}
            aria-invalid={Boolean(shown('title', errors.title))}
            autoComplete="off"
            className={`${inputClass(Boolean(shown('title', errors.title)))} w-full`}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field
            label="Servings"
            htmlFor={`${id}-servings`}
            error={shown('servings', errors.servings)}
          >
            <input
              id={`${id}-servings`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={values.servings}
              onChange={(e) => setField('servings', e.target.value)}
              onBlur={() => touch('servings')}
              aria-invalid={Boolean(shown('servings', errors.servings))}
              className={`${inputClass(Boolean(shown('servings', errors.servings)))} w-full`}
            />
          </Field>
          <Field
            label="Prep lead days"
            htmlFor={`${id}-lead`}
            error={shown('prepLeadDays', errors.prepLeadDays)}
            help="Days ahead the dish must be started"
          >
            <input
              id={`${id}-lead`}
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={values.prepLeadDays}
              onChange={(e) => setField('prepLeadDays', e.target.value)}
              onBlur={() => touch('prepLeadDays')}
              aria-invalid={Boolean(shown('prepLeadDays', errors.prepLeadDays))}
              className={`${inputClass(Boolean(shown('prepLeadDays', errors.prepLeadDays)))} w-full`}
            />
          </Field>
        </div>

        <Field label="Categories" htmlFor={`${id}-categories`}>
          <CreatableSelect<Option, true>
            inputId={`${id}-categories`}
            isMulti
            placeholder="Choose or add…"
            options={categoryOptions}
            value={values.categories.map(toOption)}
            onChange={(selected) =>
              setValues((v) => ({ ...v, categories: selected.map((o) => o.value) }))
            }
            onCreateOption={(text) =>
              setValues((v) => ({ ...v, categories: [...v.categories, text.trim()] }))
            }
            isValidNewOption={(text) =>
              Boolean(text.trim()) &&
              ![...categorySuggestions, ...values.categories].some((c) => sameText(c, text))
            }
            formatCreateLabel={(text) => `Add "${text.trim()}"`}
            theme={selectTheme}
            styles={selectStyles<Option, true>()}
            components={selectComponents}
          />
        </Field>

        <fieldset>
          <legend className="mb-2 font-medium text-stone-800">Ingredients</legend>
          {values.lines.length === 0 && (
            <p className="mb-3 text-sm text-stone-500">No ingredients yet.</p>
          )}
          <ol className="space-y-3">
            {values.lines.map((line, index) => {
              const n = index + 1;
              const lineErrors = touched.has(`line:${line.key}`)
                ? errors.lines[line.key]
                : undefined;
              const isDuplicate = line.ingredientId !== null && duplicates.has(line.ingredientId);
              return (
                <li
                  key={line.key}
                  className="rounded-xl border border-stone-200 bg-white p-3"
                  aria-label={`Ingredient row ${n}`}
                >
                  {/*
                    Phone: [ingredient ............ ][x]
                           [amount ][unit   ][up][down]
                    Wider: [ingredient ...][amount][unit][up][down][x]
                  */}
                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_7rem_auto_auto_auto]">
                    <div className="col-span-3 min-w-0 sm:col-span-1">
                      <IngredientSelect
                        ingredients={ingredients}
                        value={line.ingredientId}
                        onChange={(ingredientId) => updateLine(line.key, { ingredientId })}
                        aria-label={`Ingredient ${n}`}
                        invalid={Boolean(lineErrors?.ingredient)}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeLine(line.key)}
                      aria-label={`Remove ingredient ${n}`}
                      title="Remove ingredient"
                      className={`${iconButton} hover:text-red-700 sm:order-last`}
                    >
                      <Icon d="M6 6l12 12M18 6 6 18" />
                    </button>
                    <input
                      aria-label={`Amount ${n}`}
                      placeholder="Amount"
                      inputMode="decimal"
                      value={line.amount}
                      onChange={(e) => updateLine(line.key, { amount: e.target.value })}
                      aria-invalid={Boolean(lineErrors?.amount)}
                      className={`${inputClass(Boolean(lineErrors?.amount))} w-full min-w-0`}
                    />
                    <div className="min-w-0">
                      <CreatableSelect<Option, false>
                        aria-label={`Unit ${n}`}
                        placeholder="Unit"
                        options={UNIT_SUGGESTIONS.map(toOption)}
                        value={line.unit ? toOption(line.unit) : null}
                        onChange={(o) => updateLine(line.key, { unit: o?.value ?? '' })}
                        onCreateOption={(text) => updateLine(line.key, { unit: text.trim() })}
                        isValidNewOption={(text) =>
                          Boolean(text.trim()) && !UNIT_SUGGESTIONS.some((u) => sameText(u, text))
                        }
                        formatCreateLabel={(text) => `Use "${text.trim()}"`}
                        isClearable
                        theme={selectTheme}
                        styles={unitStyles}
                        components={{
                          ...selectComponents,
                          IndicatorSeparator: null,
                          DropdownIndicator: UnitDropdownIndicator,
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => moveLine(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ingredient ${n} up`}
                      title="Move up"
                      className={iconButton}
                    >
                      <Icon d="M12 19V5M5 12l7-7 7 7" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLine(index, 1)}
                      disabled={index === values.lines.length - 1}
                      aria-label={`Move ingredient ${n} down`}
                      title="Move down"
                      className={iconButton}
                    >
                      <Icon d="M12 5v14M5 12l7 7 7-7" />
                    </button>
                  </div>
                  {lineErrors?.ingredient && <ErrorText>{lineErrors.ingredient}</ErrorText>}
                  {lineErrors?.amount && <ErrorText>{lineErrors.amount}</ErrorText>}
                  {isDuplicate && (
                    <p className="mt-2 text-sm text-amber-700">
                      This ingredient is already in the list.
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            onClick={addLine}
            className={`${secondaryButton} mt-3 w-full sm:w-auto`}
          >
            <Icon d="M12 5v14M5 12h14" />
            Add ingredient
          </button>
        </fieldset>

        <Field label="Notes / steps" htmlFor={`${id}-notes`}>
          <textarea
            id={`${id}-notes`}
            rows={6}
            value={values.notes}
            onChange={(e) => setField('notes', e.target.value)}
            className={`${inputClass(false)} w-full py-2`}
          />
        </Field>
      </div>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-[5] border-t border-stone-200 bg-white/95 backdrop-blur md:bottom-0">
        <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center gap-3 px-4 py-3 md:px-8">
          <p
            className={`min-w-0 flex-1 text-sm ${saveError ? 'text-red-700' : 'text-stone-500'}`}
            role={saveError ? 'alert' : undefined}
          >
            {hint}
          </p>
          <div className="flex w-full gap-3 sm:w-auto">
            <button type="button" onClick={onCancel} className={`${secondaryButton} flex-1`}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={invalid || saving}
              className={`${primaryButton} flex-1`}
            >
              {saving ? 'Saving…' : submitLabel}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

function inputClass(invalid: boolean) {
  return `block min-h-11 rounded-lg border bg-white px-3 text-base focus:ring-1 focus:outline-none ${
    invalid
      ? 'border-red-700 focus:border-red-700 focus:ring-red-700'
      : 'border-stone-300 focus:border-green-700 focus:ring-green-700'
  }`;
}

function Field({
  label,
  htmlFor,
  error,
  help,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block font-medium text-stone-800">
        {label}
      </label>
      {children}
      {error ? (
        <ErrorText>{error}</ErrorText>
      ) : (
        help && <p className="mt-1 text-sm text-stone-500">{help}</p>
      )}
    </div>
  );
}

function ErrorText({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-sm text-red-700">{children}</p>;
}

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
