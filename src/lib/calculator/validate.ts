import type { Dataset } from '../../data/schema';
import { BATCH_SERVINGS, MG_PER_KG, TOLERANCE_FACTOR, WEIGHT_KG } from './constants';
import type { CalculatorInput, IngredientOverride, InputError } from './types';

export function validateInput(input: CalculatorInput, data: Dataset): InputError[] {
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

  const overrides: unknown = input.overrides ?? [];
  const report = (code: InputError['code']) => {
    if (!errors.some((e) => e.field === 'overrides' && e.code === code)) errors.push({ field: 'overrides', code });
  };
  if (!Array.isArray(overrides)) {
    report('not_overridable');
  } else {
    const base = data.bases.find((b) => b.id === input.baseId);
    const inBase = new Set(
      base ? [...base.caffeineShare.map((e) => e.ingredient), ...(base.fixedActives ?? []).map((e) => e.ingredient)] : [],
    );
    const inRange = (value: unknown, r: { min: number; max: number }) =>
      typeof value === 'number' && Number.isFinite(value) && value >= r.min && value <= r.max;
    const seen = new Set<string>();
    for (const o of overrides as unknown[]) {
      const entry = (o ?? {}) as Partial<IngredientOverride>;
      const ingredient = data.ingredients.find((i) => i.id === entry.ingredientId);
      if (ingredient === undefined || !inBase.has(ingredient.id)) {
        report('not_overridable');
        continue;
      }
      if (seen.has(ingredient.id)) report('duplicate');
      seen.add(ingredient.id);
      const hasPercent = entry.caffeinePercent !== undefined;
      const hasRatio = entry.extractRatio !== undefined;
      const bounds = hasPercent ? ingredient.caffeineOverridePercent : ingredient.extractRatioOverride;
      if (hasPercent === hasRatio || bounds === undefined) report('not_overridable');
      else if (!inRange(hasPercent ? entry.caffeinePercent : entry.extractRatio, bounds)) report('out_of_range');
    }
  }

  return errors;
}
