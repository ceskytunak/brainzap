import type { Dataset, Ingredient } from '../../data/schema';
import {
  DAILY_CAP_MG,
  EPSILON,
  FILL_FACTOR,
  HIGH_POTENCY_MG_PER_G,
  MAX_CAPSULES_PER_SERVING,
  MAX_SERVINGS_PER_DAY,
  MG_PER_KG,
  SINGLE_DOSE_CAP_MG,
  TOLERANCE_FACTOR,
} from './constants';
import type { BatchLine, CalculatorInput, CalculatorOutcome, IngredientAmount, Warning } from './types';
import { validateInput } from './validate';

function byId<T extends { id: string }>(items: T[], id: string): T {
  const found = items.find((item) => item.id === id);
  // validateInput and the dataset schema both guarantee this; reaching it is a bug.
  if (found === undefined) throw new Error(`Unknown id "${id}"`);
  return found;
}

function caffeineRange(ingredient: Ingredient): { min: number; max: number } {
  if (ingredient.caffeineMgPerG === undefined) throw new Error(`"${ingredient.id}" has no caffeine content`);
  return ingredient.caffeineMgPerG;
}

/**
 * Largest whole n <= cap with n * perUnit <= limit. Can only err low, never high.
 * The cap bounds both loops, so extreme data (1e-14, subnormals) cannot hang it.
 */
export function maxWholeUnits(limit: number, perUnit: number, cap: number): number {
  let n = Math.min(cap, Math.floor(limit / perUnit));
  while (n > 0 && n * perUnit > limit) n -= 1;
  while (n < cap && (n + 1) * perUnit <= limit) n += 1;
  return n;
}

const floorTo2 = (value: number) => Math.floor(value * 100) / 100;
const roundTo2 = (value: number) => Math.round(value * 100) / 100;

export function calculate(input: CalculatorInput, data: Dataset): CalculatorOutcome {
  // 1. Safety screen comes first, before anything else is even validated.
  //    A malformed screening value fails closed.
  if (!Array.isArray(input.screening)) return { kind: 'blocked', flags: [] };
  if (input.screening.length > 0) return { kind: 'blocked', flags: [...input.screening] };

  // 2. Never compute on invalid input.
  const errors = validateInput(input, data);
  if (errors.length > 0) return { kind: 'invalid', errors };

  const base = byId(data.bases, input.baseId);
  const capsule = byId(data.capsules, input.capsuleSize);
  const modules = input.moduleIds.map((id) => byId(data.modules, id));
  const ingredient = (id: string) => byId(data.ingredients, id);

  // 3. Caffeine target, hard-capped.
  const caffeineTargetMg = Math.min(
    MG_PER_KG[input.mode] * input.weightKg * TOLERANCE_FACTOR[input.tolerance],
    SINGLE_DOSE_CAP_MG,
  );

  const perServingMg = new Map<string, number>();
  const add = (id: string, mg: number) => perServingMg.set(id, (perServingMg.get(id) ?? 0) + mg);

  // 4. Split caffeine across sources using the UPPER bound of each source's
  //    content: real caffeine can then only fall below the target, never above.
  //    Shares are normalised: the schema tolerates a sum of 1 ± 1e-9.
  const shareSum = base.caffeineShare.reduce((sum, entry) => sum + entry.share, 0);
  let caffeineMin = 0;
  let computedMax = 0;
  for (const { ingredient: id, share } of base.caffeineShare) {
    const range = caffeineRange(ingredient(id));
    const grams = (caffeineTargetMg * (share / shareSum)) / range.max;
    add(id, grams * 1000);
    caffeineMin += grams * range.min;
    computedMax += grams * range.max;
  }
  // By construction the maximum equals the target; clamp away floating-point overshoot.
  // The tolerance absorbs float noise only; a real error must not hide behind the clamp.
  if (computedMax > caffeineTargetMg * (1 + 1e-12)) throw new Error('caffeine max exceeds target: calculation bug');
  const caffeineMax = Math.min(computedMax, caffeineTargetMg);
  if (caffeineMin > caffeineMax * (1 + 1e-12)) throw new Error('caffeine min exceeds max: invalid data');
  caffeineMin = Math.min(caffeineMin, caffeineMax);

  // 5. Modules at fixed doses.
  for (const module of modules) {
    for (const entry of module.ingredients) add(entry.ingredient, entry.mgPerServing);
  }

  // 6. Capsules, then filler so every capsule is equally full.
  let activeVolumeMl = 0;
  for (const [id, mg] of perServingMg) activeVolumeMl += mg / 1000 / ingredient(id).bulkDensityGPerMl;

  const capacityMl = capsule.volumeMl * FILL_FACTOR;
  const capsulesPerServing = Math.max(1, Math.ceil(activeVolumeMl / capacityMl - EPSILON));
  if (capsulesPerServing > MAX_CAPSULES_PER_SERVING) {
    return { kind: 'unfeasible', reason: 'too_many_capsules', capsulesNeeded: capsulesPerServing };
  }

  const filler = ingredient(base.filler);
  const fillerVolumeMl = capsulesPerServing * capacityMl - activeVolumeMl;
  add(filler.id, Math.max(0, fillerVolumeMl) * filler.bulkDensityGPerMl * 1000);

  // 7. Daily limit: caffeine cap, every module UL, and the practical ceiling.
  let maxServingsPerDay = maxWholeUnits(DAILY_CAP_MG, caffeineMax, MAX_SERVINGS_PER_DAY);
  for (const module of modules) {
    for (const entry of module.ingredients) {
      if (entry.ulMgPerDay !== undefined) {
        maxServingsPerDay = Math.min(maxServingsPerDay, maxWholeUnits(entry.ulMgPerDay, entry.mgPerServing, MAX_SERVINGS_PER_DAY));
      }
    }
  }
  if (maxServingsPerDay < 1) return { kind: 'unfeasible', reason: 'daily_limit_below_one' };

  // 8. Output.
  const perServing: IngredientAmount[] = [...perServingMg].map(([ingredientId, mg]) => ({ ingredientId, mg }));
  const perCapsule = perServing.map(({ ingredientId, mg }) => ({ ingredientId, mg: mg / capsulesPerServing }));
  const batch: BatchLine[] = perServing.map(({ ingredientId, mg }) => {
    const grams = (mg * input.batchServings) / 1000;
    // Caffeine sources round DOWN so rounding can never push a batch over the cap.
    const isCaffeine = ingredient(ingredientId).role === 'caffeine_source';
    return { ingredientId, grams: isCaffeine ? floorTo2(grams) : roundTo2(grams) };
  });

  const warnings: Warning[] = [];
  if (input.mode === 'max') warnings.push('max_mode');
  const needsDilution = base.caffeineShare.some(
    ({ ingredient: id }) => caffeineRange(ingredient(id)).max >= HIGH_POTENCY_MG_PER_G,
  );
  if (needsDilution) warnings.push('geometric_dilution');
  if (maxServingsPerDay < 2) warnings.push('daily_limit_low');

  return {
    kind: 'ok',
    result: {
      caffeineTargetMg,
      caffeinePerServingMg: { min: caffeineMin, max: caffeineMax },
      capsulesPerServing,
      perServing,
      fixedActives: [], // temporary until v2 Task 4
      labelValues: [],
      perCapsule,
      batch,
      batchCapsules: capsulesPerServing * input.batchServings,
      maxServingsPerDay,
      warnings,
    },
  };
}
