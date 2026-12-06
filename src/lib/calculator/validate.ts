import type { Dataset } from '../../data/schema';
import { BATCH_SERVINGS, MG_PER_KG, TOLERANCE_FACTOR, WEIGHT_KG } from './constants';
import type { CalculatorInput, IngredientOverride, InputError } from './types';

const OVERRIDE_KEYS = ['ingredientId', 'caffeinePercent', 'extractRatio'] as const;

/**
 * A fresh plain array with the entries of `raw`, read by index: `length` once, each own index once.
 * No method of `raw` is called, so neither a species subclass nor an own `map`/`find` can supply
 * other values than the ones validated (review F2). A hole becomes `undefined`.
 */
function ownEntries(raw: unknown[]): unknown[] {
  const copy: unknown[] = [];
  const length = raw.length;
  for (let i = 0; i < length; i++) copy.push(Object.hasOwn(raw, i) ? raw[i] : undefined);
  return copy;
}

/**
 * Plain copies of the label values, read once and from own properties only, so neither a getter
 * nor a polluted prototype can make the validated value differ from the computed one (review M1, F2).
 * `undefined` means no overrides; any other non-array is `null`. The copies are NOT validated:
 * a field is present only if the entry had it as an own property with a defined value.
 */
export function ownOverrides(raw: unknown): IngredientOverride[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return null;
  const copies: IngredientOverride[] = [];
  for (const entry of ownEntries(raw)) {
    const copy: Record<string, unknown> = {};
    if (typeof entry === 'object' && entry !== null) {
      for (const key of OVERRIDE_KEYS) {
        if (!Object.hasOwn(entry, key)) continue;
        const value: unknown = (entry as Record<string, unknown>)[key];
        if (value !== undefined) copy[key] = value;
      }
    }
    copies.push(copy as unknown as IngredientOverride);
  }
  return copies;
}

/** A list field of the input: a fresh plain copy of an array, any other value as it was read. */
const ownList = (raw: unknown): unknown => (Array.isArray(raw) ? ownEntries(raw) : raw);

/**
 * The input read exactly once: every top-level field once, the lists copied into fresh arrays and
 * the overrides into plain copies. `calculate` validates and computes this snapshot only (review F2).
 * The values are NOT validated; malformed ones are kept so validation can reject them.
 */
export interface InputSnapshot {
  input: CalculatorInput;
  /** `null` when the raw overrides were not an array. */
  overrides: IngredientOverride[] | null;
}

export function snapshotInput(raw: CalculatorInput): InputSnapshot {
  const overrides = ownOverrides(raw.overrides);
  const input = {
    weightKg: raw.weightKg,
    mode: raw.mode,
    tolerance: raw.tolerance,
    screening: ownList(raw.screening),
    baseId: raw.baseId,
    moduleIds: ownList(raw.moduleIds),
    capsuleSize: raw.capsuleSize,
    batchServings: raw.batchServings,
    overrides: overrides ?? undefined,
    confirmedDefaults: ownList(raw.confirmedDefaults),
  } as CalculatorInput;
  return { input, overrides };
}

/** A field of an `ownOverrides` copy; never falls through to the prototype. */
export function overrideField<K extends keyof IngredientOverride>(entry: IngredientOverride, key: K): unknown {
  return Object.hasOwn(entry, key) ? entry[key] : undefined;
}

export function validateInput(input: CalculatorInput, data: Dataset): InputError[] {
  const snapshot = snapshotInput(input);
  return validateWithOverrides(snapshot.input, snapshot.overrides, data);
}

/** `input` and `overrides` must come from `snapshotInput`; `calculate` passes the same snapshot it computes with. */
export function validateWithOverrides(
  input: CalculatorInput,
  overrides: IngredientOverride[] | null,
  data: Dataset,
): InputError[] {
  const errors: InputError[] = [];

  if (!Number.isFinite(input.weightKg) || input.weightKg < WEIGHT_KG.min || input.weightKg > WEIGHT_KG.max) {
    errors.push({ field: 'weightKg', code: 'out_of_range' });
  }

  if (!Number.isInteger(input.batchServings)) {
    errors.push({ field: 'batchServings', code: 'not_integer' });
  } else if (input.batchServings < BATCH_SERVINGS.min || input.batchServings > BATCH_SERVINGS.max) {
    errors.push({ field: 'batchServings', code: 'out_of_range' });
  }

  if (!Object.hasOwn(MG_PER_KG, input.mode)) errors.push({ field: 'mode', code: 'unknown_id' });
  if (!Object.hasOwn(TOLERANCE_FACTOR, input.tolerance)) errors.push({ field: 'tolerance', code: 'unknown_id' });
  if (!data.bases.some((b) => b.id === input.baseId)) errors.push({ field: 'baseId', code: 'unknown_id' });
  if (!data.capsules.some((c) => c.id === input.capsuleSize)) errors.push({ field: 'capsuleSize', code: 'unknown_id' });

  if (!Array.isArray(input.moduleIds)) {
    errors.push({ field: 'moduleIds', code: 'unknown_id' });
  } else if (input.moduleIds.some((id) => !data.modules.some((m) => m.id === id))) {
    errors.push({ field: 'moduleIds', code: 'unknown_id' });
  } else if (new Set(input.moduleIds).size !== input.moduleIds.length) {
    errors.push({ field: 'moduleIds', code: 'duplicate' });
  }

  /** One error per (field, code, ingredient); the id is attached only when the input named one as a string. */
  const report = (field: 'overrides' | 'confirmedDefaults', code: InputError['code'], ingredientId?: unknown) => {
    const id = typeof ingredientId === 'string' ? ingredientId : undefined;
    if (errors.some((e) => e.field === field && e.code === code && e.ingredientId === id)) return;
    errors.push(id === undefined ? { field, code } : { field, code, ingredientId: id });
  };

  const base = data.bases.find((b) => b.id === input.baseId);
  const inBase = new Set(
    base ? [...base.caffeineShare.map((e) => e.ingredient), ...(base.fixedActives ?? []).map((e) => e.ingredient)] : [],
  );
  const formChoiceIds = data.ingredients.filter((i) => i.formChoiceRequired === true && inBase.has(i.id)).map((i) => i.id);

  const overridden = new Set<string>();
  if (overrides === null) {
    report('overrides', 'not_overridable');
  } else {
    const inRange = (value: unknown, r: { min: number; max: number }) =>
      typeof value === 'number' && Number.isFinite(value) && value >= r.min && value <= r.max;
    for (const entry of overrides) {
      const id = overrideField(entry, 'ingredientId');
      const ingredient = typeof id === 'string' ? data.ingredients.find((i) => i.id === id) : undefined;
      if (ingredient === undefined || !inBase.has(ingredient.id)) {
        report('overrides', 'not_overridable', id);
        continue;
      }
      if (overridden.has(ingredient.id)) report('overrides', 'duplicate', ingredient.id);
      overridden.add(ingredient.id);
      const percent = overrideField(entry, 'caffeinePercent');
      const ratio = overrideField(entry, 'extractRatio');
      const hasPercent = percent !== undefined;
      const bounds = hasPercent ? ingredient.caffeineOverridePercent : ingredient.extractRatioOverride;
      if (hasPercent === (ratio !== undefined) || bounds === undefined) report('overrides', 'not_overridable', ingredient.id);
      else if (!inRange(hasPercent ? percent : ratio, bounds)) report('overrides', 'out_of_range', ingredient.id);
    }
  }

  // Explicit form choice (spec 12.5): the default powder, or a label value; never neither, never both.
  const confirmed = input.confirmedDefaults ?? [];
  const confirmedIds = new Set<string>();
  const confirmedValid = Array.isArray(confirmed) && confirmed.every((id) => typeof id === 'string');
  if (!confirmedValid) {
    report('confirmedDefaults', 'not_overridable');
  } else {
    for (const id of confirmed as string[]) {
      if (confirmedIds.has(id)) report('confirmedDefaults', 'duplicate', id);
      confirmedIds.add(id);
      if (!formChoiceIds.includes(id)) report('confirmedDefaults', 'not_overridable', id);
    }
  }
  // A malformed overrides or confirmedDefaults value has already failed closed above.
  if (overrides !== null && confirmedValid) {
    for (const id of formChoiceIds) {
      const isConfirmed = confirmedIds.has(id);
      const isOverridden = overridden.has(id);
      if (!isConfirmed && !isOverridden) report('overrides', 'form_choice_missing', id);
      else if (isConfirmed && isOverridden) report('overrides', 'conflicting_choice', id);
    }
  }

  return errors;
}
