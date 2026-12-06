import type { Dataset, Ingredient, ScreeningFlag } from '../../data/schema';
import type { CalculatorInput, CapsuleSizeId, IngredientOverride, Mode, Tolerance } from '../../lib/calculator';

/** Powder at the default content, an extract with a label value, or an extract without one (spec 12.6). */
export const FORM_CHOICES = ['powder', 'extract', 'unknown'] as const;
export type FormChoice = (typeof FORM_CHOICES)[number];

/** The calculator form's state, as typed. */
export interface FormFields {
  screening: ScreeningFlag[];
  weightKg: string;
  mode: Mode;
  tolerance: Tolerance;
  baseId: string;
  moduleIds: string[];
  capsuleSize: CapsuleSizeId;
  batchServings: string;
  /** Label values keyed by ingredient id, as typed. */
  labelValues: Record<string, string>;
  /** The explicit form choice of each `formChoiceRequired` ingredient (spec 12.5). */
  formChoices: Record<string, FormChoice>;
}

/** Strict on purpose: digits with an optional one- or two-digit decimal part, nothing else. */
export function parseDecimal(text: string): number {
  const m = /^\s*(\d{1,3})(?:[.,](\d{1,2}))?\s*$/.exec(text);
  return m ? Number(`${m[1]}.${m[2] ?? '0'}`) : Number.NaN;
}

/** Which label value an ingredient takes: % caffeine for caffeine sources, n:1 for fixed actives. */
export const kindOf = (i: Ingredient) => (i.caffeineOverridePercent !== undefined ? 'caffeine' : 'ratio');

/** The base's ingredients that take a label value, in the base's order. */
export function overridableIngredients(dataset: Dataset, baseId: string): Ingredient[] {
  const base = dataset.bases.find((b) => b.id === baseId);
  return (base ? [...base.caffeineShare.map((e) => e.ingredient), ...(base.fixedActives ?? []).map((e) => e.ingredient)] : [])
    .map((id) => dataset.ingredients.find((i) => i.id === id))
    .filter((i): i is Ingredient => i !== undefined && (i.caffeineOverridePercent !== undefined || i.extractRatioOverride !== undefined));
}

/**
 * The calculator input for the form as it stands. The only parser of the form: submit and the live
 * label both use it, so they cannot disagree. A field that is not (yet) a valid number becomes NaN or
 * an out-of-range value, which `calculate` reports as `invalid`.
 */
export function toCalculatorInput(fields: FormFields, dataset: Dataset): CalculatorInput {
  const overrides: IngredientOverride[] = [];
  const confirmedDefaults: string[] = [];
  const unknownExtracts: string[] = [];
  for (const i of overridableIngredients(dataset, fields.baseId)) {
    const text = fields.labelValues[i.id] ?? '';
    if (i.formChoiceRequired === true) {
      const choice = fields.formChoices[i.id];
      // No choice sends nothing, so validation reports form_choice_missing.
      if (choice === 'powder') confirmedDefaults.push(i.id);
      // An extract without a label value is sent as such; validation refuses it (spec 12.6).
      if (choice === 'unknown') unknownExtracts.push(i.id);
      if (choice !== 'extract') continue;
    } else if (text.trim() === '') {
      continue;
    }
    // A malformed value becomes NaN, which validation rejects as out of range for this ingredient.
    overrides.push(
      kindOf(i) === 'caffeine'
        ? { ingredientId: i.id, caffeinePercent: parseDecimal(text) }
        : { ingredientId: i.id, extractRatio: parseDecimal(text) },
    );
  }
  return {
    weightKg: parseDecimal(fields.weightKg),
    mode: fields.mode,
    tolerance: fields.tolerance,
    screening: fields.screening,
    baseId: fields.baseId,
    moduleIds: fields.moduleIds,
    capsuleSize: fields.capsuleSize,
    batchServings: Number(fields.batchServings),
    overrides,
    confirmedDefaults,
    unknownExtracts,
  };
}
