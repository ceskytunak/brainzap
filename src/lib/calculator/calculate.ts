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
import { overrideField, snapshotInput, validateWithOverrides } from './validate';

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

/**
 * Rounds DOWN to a multiple of 1 / `steps`, and never returns more than `value`, even where the
 * product `value × steps` rounds up to a whole number in floating point.
 *
 * On an exact decimal it may lose one step: 0.29 × 100 = 28.999999999999996 floors to 0.28, not 0.29.
 * That is intentional (review M6): it can only weigh out less, never more. Do NOT "fix" it with
 * Math.round, which would round some values up and could push a batch over a caffeine cap or a UL.
 */
function floorTo(value: number, steps: number): number {
  const whole = Math.floor(value * steps);
  const floored = whole / steps;
  return floored > value ? (whole - 1) / steps : floored;
}
/** Batch resolution of an active: 0.01 g from 1 g up, 0.001 g (1 mg) below (review F1). */
const floorBatchGrams = (grams: number) => (grams >= 1 ? floorTo(grams, 100) : floorTo(grams, 1000));
const roundTo2 = (value: number) => Math.round(value * 100) / 100;

export function calculate(rawInput: CalculatorInput, data: Dataset): CalculatorOutcome {
  // 0. Read the input exactly once. Everything below, validation included, sees only this
  //    snapshot, so a getter, a species subclass or an own method cannot make the validated
  //    value differ from the computed one (review M1, F2).
  const { input, overrides } = snapshotInput(rawInput);

  // 1. Safety screen comes first, before anything else is even validated.
  //    A malformed screening value fails closed.
  if (!Array.isArray(input.screening)) return { kind: 'blocked', flags: [] };
  if (input.screening.length > 0) return { kind: 'blocked', flags: [...input.screening] };

  // 2. Never compute on invalid input.
  const errors = validateWithOverrides(input, overrides, data);
  if (errors.length > 0 || overrides === null) return { kind: 'invalid', errors };

  const base = byId(data.bases, input.baseId);
  const capsule = byId(data.capsules, input.capsuleSize);
  const modules = input.moduleIds.map((id) => byId(data.modules, id));
  const ingredient = (id: string) => byId(data.ingredients, id);
  const overrideFor = (id: string) => overrides.find((o) => overrideField(o, 'ingredientId') === id);
  /**
   * The sourced range, unless the user gave a label value outside it (spec 12.2, 12.6). A label value
   * inside the sourced range (bounds inclusive) is computed like the default path, with the range
   * maximum, so a label never makes the calculator assume less caffeine than the sourced maximum.
   * Only a value outside the range (a non-standard product) is taken as exact.
   */
  const effectiveCaffeine = (i: Ingredient) => {
    const sourced = caffeineRange(i);
    const o = overrideFor(i.id);
    const percent = o === undefined ? undefined : (overrideField(o, 'caffeinePercent') as number | undefined);
    if (percent === undefined) return sourced;
    const mgPerG = percent * 10;
    return mgPerG >= sourced.min && mgPerG <= sourced.max ? sourced : { min: mgPerG, max: mgPerG };
  };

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
    const range = effectiveCaffeine(ingredient(id));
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

  // 4b. Fixed actives of the base: same dose in every mode. The dose counts
  //     dried-material equivalents; an n:1 extract only shrinks the mass (spec 12.1).
  const fixedActives = (base.fixedActives ?? []).map((entry) => {
    const o = overrideFor(entry.ingredient);
    const extractRatio = (o === undefined ? undefined : (overrideField(o, 'extractRatio') as number | undefined)) ?? 1;
    const mg = entry.mgPerServing / extractRatio;
    add(entry.ingredient, mg);
    return { ingredientId: entry.ingredient, mg, rootEquivalentMg: entry.mgPerServing, extractRatio };
  });

  // 5. Modules at fixed doses.
  for (const module of modules) {
    for (const entry of module.ingredients) add(entry.ingredient, entry.mgPerServing);
  }

  // 6. Capsules, then filler so every capsule is equally full.
  let activeVolumeMl = 0;
  // An extract's bulk density is assumed equal to the root powder's; this affects capsule fit only, not the dose.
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
  // Per ingredient, across base and modules: summed dose against the smallest UL.
  const doseById = new Map<string, number>();
  const ulById = new Map<string, number>();
  for (const entry of [...(base.fixedActives ?? []), ...modules.flatMap((m) => m.ingredients)]) {
    doseById.set(entry.ingredient, (doseById.get(entry.ingredient) ?? 0) + entry.mgPerServing);
    if (entry.ulMgPerDay !== undefined) {
      ulById.set(entry.ingredient, Math.min(ulById.get(entry.ingredient) ?? Infinity, entry.ulMgPerDay));
    }
  }
  for (const [id, ul] of ulById) {
    maxServingsPerDay = Math.min(maxServingsPerDay, maxWholeUnits(ul, doseById.get(id)!, MAX_SERVINGS_PER_DAY));
  }
  if (maxServingsPerDay < 1) return { kind: 'unfeasible', reason: 'daily_limit_below_one' };

  // 8. Output.
  const perServing: IngredientAmount[] = [...perServingMg].map(([ingredientId, mg]) => ({ ingredientId, mg }));
  const perCapsule = perServing.map(({ ingredientId, mg }) => ({ ingredientId, mg: mg / capsulesPerServing }));
  const batch: BatchLine[] = perServing.map(({ ingredientId, mg }) => {
    const grams = (mg * input.batchServings) / 1000;
    // Every active rounds DOWN, so rounding can never push a batch over a caffeine cap or a UL.
    // Only the inert filler rounds to nearest.
    const isFiller = ingredient(ingredientId).role === 'filler';
    return { ingredientId, grams: isFiller ? roundTo2(grams) : floorBatchGrams(grams) };
  });

  // 9. Fail closed: every number of an ok result must be finite. Validation should make this
  //    unreachable; if extreme data or a missed input path gets here, the user sees an input
  //    error instead of a recipe with NaN or Infinity in it. Returning `invalid` rather than
  //    throwing keeps the UI on its normal error path (a throw would surface as a broken form).
  const amounts = [
    caffeineTargetMg,
    caffeineMin,
    caffeineMax,
    capsulesPerServing,
    maxServingsPerDay,
    ...perServing.map((a) => a.mg),
    ...perCapsule.map((a) => a.mg),
    ...batch.map((b) => b.grams),
    ...fixedActives.flatMap((f) => [f.mg, f.rootEquivalentMg, f.extractRatio]),
  ];
  if (!amounts.every(Number.isFinite)) return { kind: 'invalid', errors: [{ field: 'overrides', code: 'out_of_range' }] };

  const warnings: Warning[] = [];
  if (input.mode === 'max') warnings.push('max_mode');
  const needsDilution = base.caffeineShare.some(
    ({ ingredient: id }) => effectiveCaffeine(ingredient(id)).max >= HIGH_POTENCY_MG_PER_G,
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
      fixedActives,
      labelValues: overrides.map((o) => ({ ...o })), // already plain copies from ownOverrides
      perCapsule,
      batch,
      batchCapsules: capsulesPerServing * input.batchServings,
      maxServingsPerDay,
      warnings,
    },
  };
}
