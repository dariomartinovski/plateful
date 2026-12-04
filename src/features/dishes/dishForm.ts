import type { Dish, DishLine } from '../../types';

export const DEFAULT_CATEGORIES = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Work'];
export const UNIT_SUGGESTIONS = ['g', 'kg', 'ml', 'l', 'pcs', 'tbsp', 'tsp', 'cup'];

/** One editable ingredient row. Numbers are kept as the text the user typed. */
export interface LineDraft {
  key: string;
  ingredientId: string | null;
  amount: string;
  unit: string;
}

export interface DishFormValues {
  title: string;
  servings: string;
  categories: string[];
  prepLeadDays: string;
  notes: string;
  lines: LineDraft[];
}

export interface DishFormErrors {
  title?: string;
  servings?: string;
  prepLeadDays?: string;
  /** Errors per row, by row key. */
  lines: Record<string, { ingredient?: string; amount?: string }>;
}

/** The dish fields the editor saves. */
export type DishFormData = Pick<
  Dish,
  'title' | 'servings' | 'categories' | 'prepLeadDays' | 'notes' | 'lines'
>;

export const newLineKey = () => crypto.randomUUID();

export const emptyLine = (): LineDraft => ({
  key: newLineKey(),
  ingredientId: null,
  amount: '',
  unit: '',
});

export function emptyDishForm(): DishFormValues {
  return {
    title: '',
    servings: '2',
    categories: [],
    prepLeadDays: '0',
    notes: '',
    lines: [emptyLine()],
  };
}

export function dishToForm(dish: DishFormData): DishFormValues {
  return {
    title: dish.title,
    servings: String(dish.servings),
    categories: [...dish.categories],
    prepLeadDays: String(dish.prepLeadDays),
    notes: dish.notes,
    lines: [
      ...dish.lines.map((line) => ({
        key: newLineKey(),
        ingredientId: line.ingredientId,
        amount: line.amount === null ? '' : String(line.amount),
        unit: line.unit ?? '',
      })),
      emptyLine(),
    ],
  };
}

/** Parses a typed number; accepts a decimal comma ("1,5"). Empty or invalid gives NaN. */
export function parseNumber(text: string): number {
  const trimmed = text.trim().replace(',', '.');
  if (!trimmed || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

const isEmptyLine = (line: LineDraft) =>
  !line.ingredientId && !line.amount.trim() && !line.unit.trim();

export function validateDishForm(values: DishFormValues): DishFormErrors {
  const errors: DishFormErrors = { lines: {} };

  if (!values.title.trim()) errors.title = 'Title is required.';

  const servings = parseNumber(values.servings);
  if (!Number.isInteger(servings) || servings < 1)
    errors.servings = 'Servings must be a whole number of at least 1.';

  const lead = parseNumber(values.prepLeadDays);
  if (!Number.isInteger(lead) || lead < 0)
    errors.prepLeadDays = 'Prep lead days must be a whole number, 0 or more.';

  for (const line of values.lines) {
    if (isEmptyLine(line)) continue;
    const lineErrors: { ingredient?: string; amount?: string } = {};
    if (!line.ingredientId) lineErrors.ingredient = 'Choose an ingredient or clear this row.';
    if (line.amount.trim()) {
      const amount = parseNumber(line.amount);
      if (!(amount > 0)) lineErrors.amount = 'Amount must be a number above 0.';
    }
    if (lineErrors.ingredient || lineErrors.amount) errors.lines[line.key] = lineErrors;
  }

  return errors;
}

export function hasErrors(errors: DishFormErrors): boolean {
  return Boolean(
    errors.title || errors.servings || errors.prepLeadDays || Object.keys(errors.lines).length,
  );
}

/** Ingredient ids that appear on more than one row. */
export function duplicateIngredientIds(lines: readonly LineDraft[]): Set<string> {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const { ingredientId } of lines) {
    if (!ingredientId) continue;
    if (seen.has(ingredientId)) dupes.add(ingredientId);
    seen.add(ingredientId);
  }
  return dupes;
}

/** Converts valid form values to dish data; completely empty rows are dropped. */
export function formToDish(values: DishFormValues): DishFormData {
  const categories = new Map<string, string>();
  for (const c of values.categories) {
    const trimmed = c.trim();
    if (trimmed && !categories.has(trimmed.toLowerCase()))
      categories.set(trimmed.toLowerCase(), trimmed);
  }

  const lines: DishLine[] = values.lines
    .filter((line): line is LineDraft & { ingredientId: string } => Boolean(line.ingredientId))
    .map((line) => ({
      ingredientId: line.ingredientId,
      amount: line.amount.trim() ? parseNumber(line.amount) : null,
      unit: line.unit.trim() || null,
    }));

  return {
    title: values.title.trim(),
    servings: parseNumber(values.servings),
    categories: [...categories.values()],
    prepLeadDays: parseNumber(values.prepLeadDays),
    notes: values.notes.trim(),
    lines,
  };
}
