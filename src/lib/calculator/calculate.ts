import type { Dataset, Ingredient } from '../../data/schema';
import {
  DAILY_CAP_MG,
  EPSILON,
  LIGHT_RECOMMENDED_BELOW_KG,
  MAX_MG_PER_KG,
  MAX_SERVINGS_PER_DAY,
  MODE_ACTIVE_FRACTION,
  SINGLE_DOSE_CAP_MG,
  TOLERANCE_FACTOR,
} from './constants';
import type { BatchLine, CalculatorInput, CalculatorOutcome, IngredientAmount, Mode, RecipeActive, ReductionReason, Warning } from './types';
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

/** Strongest first: the order in which a reduced result looks for the mode to suggest. */
const MODES_STRONGEST_FIRST: readonly Mode[] = ['max', 'balanced', 'light'];

/**
 * Fail closed on data the calculator cannot trust: the user sees an input error instead of a recipe,
 * and the island never crashes on a throw (review I2). Validation and the schema should make it unreachable.
 */
const failClosed = (): CalculatorOutcome => ({ kind: 'invalid', errors: [{ field: 'overrides', code: 'out_of_range' }] });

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
  const ingredient = (id: string) => byId(data.ingredients, id);
  const overrideFor = (id: string) => overrides.find((o) => overrideField(o, 'ingredientId') === id);
  /**
   * The sourced range, unless the user gave a label value outside it (spec 12.2, 12.6). A label value
   * inside the sourced range (bounds inclusive) is computed like the default path, with the range
   * maximum. Only a value outside the range (a non-standard product) is taken as exact.
   */
  const effectiveCaffeine = (i: Ingredient) => {
    const sourced = caffeineRange(i);
    const o = overrideFor(i.id);
    const percent = o === undefined ? undefined : (overrideField(o, 'caffeinePercent') as number | undefined);
    if (percent === undefined) return sourced;
    const mgPerG = percent * 10;
    return mgPerG >= sourced.min && mgPerG <= sourced.max ? sourced : { min: mgPerG, max: mgPerG };
  };
  const extractRatioFor = (id: string) => {
    const o = overrideFor(id);
    return (o === undefined ? undefined : (overrideField(o, 'extractRatio') as number | undefined)) ?? 1;
  };

  // 3. The recipe scaled to fill the capsule (spec 14.2): s = fillMg / Σ recipe mg.
  const recipeTotalMg = base.recipe.reduce((sum, entry) => sum + entry.mg, 0);
  const scale = capsule.fillMg / recipeTotalMg;

  /**
   * One serving at active fraction 1 (spec 14.2). Each entry's dose is in its default form (dried root,
   * plain powder). A label value changes the powder mass only, never the dose: a caffeine source keeps
   * its caffeine at the sourced maximum, an n:1 extract keeps its root equivalent.
   */
  const full = base.recipe.map((entry) => {
    const item = ingredient(entry.ingredient);
    const dose = entry.mg * scale;
    if (item.role === 'caffeine_source') {
      const caffeineMg = (dose * caffeineRange(item).max) / 1000;
      const content = effectiveCaffeine(item);
      return { entry, item, dose, mass: (caffeineMg / content.max) * 1000, content };
    }
    return { entry, item, dose, mass: dose / extractRatioFor(entry.ingredient), content: { min: 0, max: 0 } };
  });
  /** Every mass and dose scales linearly with the active fraction (spec 14.3). */
  const servingAt = (fraction: number) => {
    const lines = full.map((l) => {
      const mass = l.mass * fraction;
      return { ...l, dose: l.dose * fraction, mass, caffeineMin: (mass * l.content.min) / 1000, caffeineMax: (mass * l.content.max) / 1000 };
    });
    return {
      lines,
      activeMg: lines.reduce((sum, l) => sum + l.mass, 0),
      caffeineMin: lines.reduce((sum, l) => sum + l.caffeineMin, 0),
      caffeineMax: lines.reduce((sum, l) => sum + l.caffeineMax, 0),
    };
  };

  // 4. Weight and tolerance only check the result (spec 14.3): 200 mg and 3 mg/kg × tolerance per serving.
  //    A mode too strong, or a blend too big for the capsule, is reduced to the largest active fraction
  //    that meets both, instead of failing: f = min(mode fraction, fillMg / M1, cap / C1).
  const singleDoseLimitMg = Math.min(SINGLE_DOSE_CAP_MG, MAX_MG_PER_KG * TOLERANCE_FACTOR[input.tolerance] * input.weightKg);
  const requestedFraction = MODE_ACTIVE_FRACTION[input.mode];
  const atOne = servingAt(1);
  const capLimit = singleDoseLimitMg / atOne.caffeineMax;
  // The default forms fill the capsule exactly at f = 1; the tolerance keeps float noise in that sum
  // from counting as a reduction. The filler below absorbs it.
  const fillBinds = atOne.activeMg * requestedFraction > capsule.fillMg * (1 + EPSILON);
  const fillLimit = fillBinds ? capsule.fillMg / atOne.activeMg : Infinity;
  let activeFraction = Math.min(requestedFraction, fillLimit, capLimit);
  let serving = servingAt(activeFraction);
  // cap / C1 × C1 may land one float step above the cap; step down until it holds exactly.
  for (let i = 0; i < 64 && serving.caffeineMax > singleDoseLimitMg; i++) {
    activeFraction *= 1 - 1e-15;
    serving = servingAt(activeFraction);
  }
  if (!(serving.caffeineMax <= singleDoseLimitMg)) return failClosed();
  const reduced = activeFraction < requestedFraction;
  const reductionReasons: ReductionReason[] = [];
  if (reduced && capLimit <= fillLimit) reductionReasons.push('caffeine_cap');
  if (reduced && fillLimit <= capLimit) reductionReasons.push('capsule_fill');
  const suggestedMode = reduced ? (MODES_STRONGEST_FIRST.find((m) => MODE_ACTIVE_FRACTION[m] <= activeFraction) ?? null) : null;

  const { lines, caffeineMax } = serving;
  let { caffeineMin } = serving;
  if (caffeineMin > caffeineMax * (1 + 1e-12)) return failClosed();
  caffeineMin = Math.min(caffeineMin, caffeineMax);

  // 5. Beetroot fills the rest; never negative (float noise of the exact fill only).
  const fillerMg = Math.max(0, capsule.fillMg - serving.activeMg);

  // 6. Daily limit: the 400 mg caffeine cap, every UL (in default-form doses, so ginseng counts
  //    dried root), and the practical ceiling of 3.
  let maxServingsPerDay = maxWholeUnits(DAILY_CAP_MG, caffeineMax, MAX_SERVINGS_PER_DAY);
  for (const l of lines) {
    if (l.entry.ulMgPerDay !== undefined) {
      maxServingsPerDay = Math.min(maxServingsPerDay, maxWholeUnits(l.entry.ulMgPerDay, l.dose, MAX_SERVINGS_PER_DAY));
    }
  }
  if (maxServingsPerDay < 1) return { kind: 'unfeasible', reason: 'daily_limit_below_one' };

  // 7. Output.
  const perServing: IngredientAmount[] = [
    ...lines.map((l) => ({ ingredientId: l.entry.ingredient, mg: l.mass })),
    { ingredientId: base.filler, mg: fillerMg },
  ];
  const recipeActives: RecipeActive[] = lines
    .filter((l) => l.item.extractRatioOverride !== undefined)
    .map((l) => ({ ingredientId: l.entry.ingredient, mg: l.mass, rootEquivalentMg: l.dose, extractRatio: extractRatioFor(l.entry.ingredient) }));
  const batch: BatchLine[] = perServing.map(({ ingredientId, mg }) => {
    const grams = (mg * input.batchServings) / 1000;
    // Every active rounds DOWN, so rounding can never push a batch over a caffeine cap or a UL.
    // Only the inert filler rounds to nearest.
    const isFiller = ingredient(ingredientId).role === 'filler';
    return { ingredientId, grams: isFiller ? roundTo2(grams) : floorBatchGrams(grams) };
  });

  // 8. Fail closed: every number of an ok result must be finite. Validation should make this
  //    unreachable; if extreme data or a missed input path gets here, the user sees an input
  //    error instead of a recipe with NaN or Infinity in it.
  const amounts = [
    caffeineMin,
    caffeineMax,
    maxServingsPerDay,
    ...perServing.map((a) => a.mg),
    ...batch.map((b) => b.grams),
    ...recipeActives.flatMap((f) => [f.mg, f.rootEquivalentMg, f.extractRatio]),
  ];
  if (!amounts.every(Number.isFinite)) return failClosed();

  const warnings: Warning[] = [];
  if (input.mode === 'max') warnings.push('max_mode');
  if (reduced) warnings.push('fraction_reduced');
  if (input.weightKg < LIGHT_RECOMMENDED_BELOW_KG && input.mode !== 'light') warnings.push('light_recommended');
  if (maxServingsPerDay < 2) warnings.push('daily_limit_low');

  return {
    kind: 'ok',
    result: {
      requestedFraction,
      activeFraction,
      reductionReasons,
      suggestedMode,
      caffeinePerServingMg: { min: caffeineMin, max: caffeineMax },
      capsulesPerServing: 1,
      perServing,
      recipeActives,
      labelValues: overrides.map((o) => ({ ...o })), // already plain copies from ownOverrides
      batch,
      batchCapsules: input.batchServings,
      maxServingsPerDay,
      warnings,
    },
  };
}
