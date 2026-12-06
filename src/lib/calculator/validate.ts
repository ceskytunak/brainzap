import type { Dataset } from '../../data/schema';
import { BATCH_SERVINGS, MG_PER_KG, TOLERANCE_FACTOR, WEIGHT_KG } from './constants';
import type { CalculatorInput, InputError } from './types';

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

  return errors;
}
