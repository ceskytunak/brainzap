import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import { calculate, maxWholeUnits } from './calculate';
import type { CalculatorInput, CalculatorResult, IngredientOverride, Mode } from './types';

// The fixture's `easy` base is the spec 14 recipe; ginseng needs an explicit form choice (spec 12.5).
const baseInput: CalculatorInput = {
  weightKg: 80,
  mode: 'max',
  tolerance: 'normal',
  screening: [],
  baseId: 'easy',
  moduleIds: [],
  capsuleSize: '00',
  batchServings: 100,
  confirmedDefaults: ['panax_ginseng'],
};

function ok(input: Partial<CalculatorInput>, data = fixtureDataset): CalculatorResult {
  const outcome = calculate({ ...baseInput, ...input }, data);
  if (outcome.kind !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(outcome)}`);
  return outcome.result;
}

const mgOf = (r: CalculatorResult, id: string) => r.perServing.find((a) => a.ingredientId === id)?.mg;
const gramsOf = (r: CalculatorResult, id: string) => r.batch.find((b) => b.ingredientId === id)?.grams;
const totalMg = (r: CalculatorResult) => r.perServing.reduce((sum, a) => sum + a.mg, 0);

/*
 * Spec 14.4, computed independently in Python (not from this code): s = 600 / 634 = 0.946372,
 * mass = recipe mg × s × fraction (max 1, balanced 0.8, light 0.5), beetroot fills the rest.
 * Caffeine max/min at 1015/985 (anhydrous), 51.8/13.27 (matcha), 60/11 (guarana) mg/g.
 * The 3-decimal caffeine values are the same computation, the table prints 2 decimals.
 */
const SPEC_14_4: Record<Mode, {
  matcha: number; ginseng: number; guarana: number; anhydrous: number; nicotinamide: number; b6: number;
  beetroot: number; caffeineMin: number; caffeineMax: number; servings: number;
}> = {
  max: { matcha: 208.202, ginseng: 141.956, guarana: 123.028, anhydrous: 94.637, nicotinamide: 28.391, b6: 3.785, beetroot: 0, caffeineMin: 97.334, caffeineMax: 114.223, servings: 3 },
  balanced: { matcha: 166.562, ginseng: 113.565, guarana: 98.423, anhydrous: 75.710, nicotinamide: 22.713, b6: 3.028, beetroot: 120, caffeineMin: 77.867, caffeineMax: 91.379, servings: 3 },
  light: { matcha: 104.101, ginseng: 70.978, guarana: 61.514, anhydrous: 47.319, nicotinamide: 14.196, b6: 1.893, beetroot: 300, caffeineMin: 48.667, caffeineMax: 57.112, servings: 3 },
};
/** The table's own 2-decimal caffeine column. */
const SPEC_14_4_CAFFEINE_2DP: Record<Mode, [number, number]> = { max: [97.33, 114.22], balanced: [77.87, 91.38], light: [48.67, 57.11] };

describe.each(['max', 'balanced', 'light'] as const)('calculate: spec 14.4 table, %s mode (80 kg, normal, default forms, 00)', (mode) => {
  const r = ok({ mode });
  const row = SPEC_14_4[mode];

  test('every mass per serving to 3 decimals', () => {
    expect(mgOf(r, 'matcha')).toBeCloseTo(row.matcha, 3);
    expect(mgOf(r, 'panax_ginseng')).toBeCloseTo(row.ginseng, 3);
    expect(mgOf(r, 'guarana')).toBeCloseTo(row.guarana, 3);
    expect(mgOf(r, 'caffeine_anhydrous')).toBeCloseTo(row.anhydrous, 3);
    expect(mgOf(r, 'nicotinamide')).toBeCloseTo(row.nicotinamide, 3);
    expect(mgOf(r, 'vitamin_b6')).toBeCloseTo(row.b6, 3);
  });
  test('the beetroot filler', () => expect(mgOf(r, 'beetroot')).toBeCloseTo(row.beetroot, 3));
  test('caffeine min and max per serving', () => {
    expect(r.caffeinePerServingMg.min).toBeCloseTo(row.caffeineMin, 3);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(row.caffeineMax, 3);
    expect(r.caffeinePerServingMg.min).toBeCloseTo(SPEC_14_4_CAFFEINE_2DP[mode][0], 2);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(SPEC_14_4_CAFFEINE_2DP[mode][1], 2);
  });
  test('servings per day', () => expect(r.maxServingsPerDay).toBe(row.servings));
  test('one capsule per serving, filled to exactly 600 mg', () => {
    expect(r.capsulesPerServing).toBe(1);
    expect(totalMg(r)).toBeCloseTo(600, 9);
    expect(r.batchCapsules).toBe(100);
  });
  test('perServing lists every recipe entry and the filler, in recipe order', () => {
    expect(r.perServing.map((a) => a.ingredientId)).toEqual([
      'matcha', 'panax_ginseng', 'guarana', 'caffeine_anhydrous', 'nicotinamide', 'vitamin_b6', 'beetroot',
    ]);
  });
  test('ginseng is reported in dried-root equivalents', () => {
    expect(r.recipeActives).toHaveLength(1);
    expect(r.recipeActives[0]).toMatchObject({ ingredientId: 'panax_ginseng', extractRatio: 1 });
    expect(r.recipeActives[0]!.mg).toBeCloseTo(row.ginseng, 3);
    expect(r.recipeActives[0]!.rootEquivalentMg).toBeCloseTo(row.ginseng, 3);
  });
  test('no reduction: the active fraction is the mode fraction', () => {
    expect(r.requestedFraction).toBe({ max: 1, balanced: 0.8, light: 0.5 }[mode]);
    expect(r.activeFraction).toBe(r.requestedFraction);
    expect(r.reductionReasons).toEqual([]);
    expect(r.suggestedMode).toBeNull();
    expect(r.warnings).not.toContain('fraction_reduced');
  });
});

describe('calculate: batch', () => {
  test('actives are floored, the filler rounds to nearest (balanced, batch 100)', () => {
    const r = ok({ mode: 'balanced' });
    // anhydrous 75.7098 mg × 100 = 7.57098 g → 7.57; matcha 16.65615 g → 16.65 (nearest would be 16.66).
    expect(gramsOf(r, 'caffeine_anhydrous')).toBe(7.57);
    expect(gramsOf(r, 'matcha')).toBe(16.65);
    // vitamin B6 3.0284 mg × 100 = 0.30284 g; below 1 g the step is 1 mg → 0.302 g.
    expect(gramsOf(r, 'vitamin_b6')).toBe(0.302);
    expect(gramsOf(r, 'beetroot')).toBe(12);
  });
  test('the filler row is present even when it is 0 (max mode)', () => {
    const r = ok({});
    expect(mgOf(r, 'beetroot')).toBe(0);
    expect(gramsOf(r, 'beetroot')).toBe(0);
  });
  test('the 0 capsule is gone (spec 14.1): only 00 is offered', () => {
    expect(fixtureDataset.capsules.map((c) => c.id)).toEqual(['00']);
    expect(calculate({ ...baseInput, capsuleSize: '0' } as unknown as CalculatorInput, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'capsuleSize', code: 'unknown_id' }],
    });
  });
});

describe('calculate: weight and tolerance reduce the active fraction continuously (spec 14.3)', () => {
  /*
   * f = min(mode fraction, fillMg / M1, cap / C1), cap = min(200, 3 × tolerance × kg). M1 and C1 are the
   * active mass and the caffeine maximum at f = 1. Default forms: C1 = 114.2233 mg (spec 14.4, max row).
   * Hand-computed in Python from the spec 14.4 inputs, not from this code.
   */
  const C1 = 114.22334384858044;

  test('max at 50 kg low tolerance: cap 105 mg, f = 105 / C1, reason caffeine_cap, suggested balanced', () => {
    const r = ok({ weightKg: 50, tolerance: 'low' });
    expect(r.requestedFraction).toBe(1);
    expect(r.activeFraction).toBeCloseTo(105 / C1, 9);
    expect(r.activeFraction).toBeCloseTo(0.91925, 5);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(105, 9);
    expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(105);
    expect(mgOf(r, 'beetroot')).toBeCloseTo(48.449, 3);
    expect(mgOf(r, 'matcha')).toBeCloseTo(208.2019 * (105 / C1), 3);
    expect(totalMg(r)).toBeCloseTo(600, 9);
    expect(r.reductionReasons).toEqual(['caffeine_cap']);
    expect(r.suggestedMode).toBe('balanced');
    expect(r.warnings).toEqual(['max_mode', 'fraction_reduced', 'light_recommended']);
  });
  test('balanced at 50 kg low tolerance is not reduced (91.38 / 2.1 = 43.5 kg)', () => {
    const r = ok({ weightKg: 50, tolerance: 'low', mode: 'balanced' });
    expect(r.activeFraction).toBe(0.8);
    expect(r.reductionReasons).toEqual([]);
  });
  test('light at 40 kg low tolerance is not reduced (57.11 / 2.1 = 27.2 kg)', () => {
    expect(ok({ weightKg: 40, tolerance: 'low', mode: 'light' }).activeFraction).toBe(0.5);
  });
  test('the low-tolerance threshold for max is exact: 54.40 kg full, 54.39 kg reduced', () => {
    expect(ok({ weightKg: 54.4, tolerance: 'low' }).activeFraction).toBe(1);
    const r = ok({ weightKg: 54.39, tolerance: 'low' });
    expect(r.activeFraction).toBeCloseTo((3 * 0.7 * 54.39) / C1, 9);
    expect(r.reductionReasons).toEqual(['caffeine_cap']);
  });
  test('the suggested mode is the strongest mode at or below f, or null (strong base: C1 = 175.56 mg)', () => {
    const strong = { baseId: 'strong', confirmedDefaults: [] };
    // 55 kg normal: f = 165 / 175.56 = 0.93985 → balanced.
    const r55 = ok({ ...strong, weightKg: 55 });
    expect(r55.activeFraction).toBeCloseTo(0.9398496, 7);
    expect(r55.suggestedMode).toBe('balanced');
    // 40 kg low, light: f = 84 / 175.56 = 0.47847, below every mode → null; the caffeine is exactly the cap.
    const r40 = ok({ ...strong, weightKg: 40, tolerance: 'low', mode: 'light' });
    expect(r40.requestedFraction).toBe(0.5);
    expect(r40.activeFraction).toBeCloseTo(0.4784689, 7);
    expect(r40.caffeinePerServingMg.max).toBeCloseTo(84, 9);
    expect(r40.caffeinePerServingMg.max).toBeLessThanOrEqual(84);
    expect(r40.suggestedMode).toBeNull();
    expect(r40.reductionReasons).toEqual(['caffeine_cap']);
    // Balanced at 55 kg: f = min(0.8, 0.93985) = 0.8, nothing reduced.
    expect(ok({ ...strong, weightKg: 55, mode: 'balanced' }).suggestedMode).toBeNull();
  });
  test('200 mg per serving is a cap at any weight', () => {
    const data = structuredClone(fixtureDataset);
    // 200 mg anhydrous + 400 mg matcha (s = 1): C1 = 203 + 20.72 = 223.72 mg; f = 200 / 223.72 = 0.89397.
    data.bases.find((b) => b.id === 'strong')!.recipe = [
      { ingredient: 'caffeine_anhydrous', mg: 200 },
      { ingredient: 'matcha', mg: 400 },
    ];
    const strong = { baseId: 'strong', confirmedDefaults: [], weightKg: 150 };
    const max = ok(strong, data);
    expect(max.activeFraction).toBeCloseTo(0.8939746, 7);
    expect(max.caffeinePerServingMg.max).toBeCloseTo(200, 9);
    expect(max.caffeinePerServingMg.max).toBeLessThanOrEqual(200);
    expect(max.reductionReasons).toEqual(['caffeine_cap']);
    expect(max.suggestedMode).toBe('balanced');
    expect(max.maxServingsPerDay).toBe(2);
    const r = ok({ ...strong, mode: 'balanced' }, data);
    expect(r.activeFraction).toBe(0.8);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(178.976, 3);
    // 400 / 178.98 → 2 servings a day.
    expect(r.maxServingsPerDay).toBe(2);
  });
  test('under 60 kg the calculator recommends light, without blocking', () => {
    expect(ok({ weightKg: 59.9, mode: 'balanced' }).warnings).toContain('light_recommended');
    expect(ok({ weightKg: 59.9, mode: 'max' }).warnings).toContain('light_recommended');
    expect(ok({ weightKg: 59.9, mode: 'light' }).warnings).not.toContain('light_recommended');
    expect(ok({ weightKg: 60, mode: 'balanced' }).warnings).not.toContain('light_recommended');
  });
  test('max mode warns; the other modes do not', () => {
    expect(ok({}).warnings).toEqual(['max_mode']);
    expect(ok({ mode: 'balanced' }).warnings).toEqual([]);
  });
});

describe('calculate: label values change the powder mass, never the dose (spec 14.2)', () => {
  const withOverride = (o: IngredientOverride, input: Partial<CalculatorInput> = {}) => ok({ ...input, overrides: [o] });

  test('caffeine 95 % (outside 98.5–101.5 %): anhydrous mass 75.710 × 1.015 / 0.95, caffeine unchanged (balanced)', () => {
    const plain = ok({ mode: 'balanced' });
    const r = withOverride({ ingredientId: 'caffeine_anhydrous', caffeinePercent: 95 }, { mode: 'balanced' });
    const mass = (plain.perServing.find((a) => a.ingredientId === 'caffeine_anhydrous')!.mg * 1.015) / 0.95;
    expect(mgOf(r, 'caffeine_anhydrous')).toBeCloseTo(mass, 9);
    expect(mgOf(r, 'caffeine_anhydrous')).toBeCloseTo(80.890, 3);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(plain.caffeinePerServingMg.max, 9);
    // A lower content needs MORE powder, so the filler shrinks by the difference.
    expect(mgOf(r, 'beetroot')).toBeCloseTo(120 - (80.890 - 75.710), 2);
    expect(totalMg(r)).toBeCloseTo(600, 9);
    expect(r.labelValues).toEqual([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 95 }]);
  });
  test('caffeine 95 % in max mode would overfill the capsule: f = 600 / M1, reason capsule_fill', () => {
    // 94.637 × 1.015 / 0.95 = 101.112 mg; at f = 1 the active mix weighs M1 = 606.475 mg in a 600 mg capsule.
    const M1 = 606.4751784824838;
    const r = withOverride({ ingredientId: 'caffeine_anhydrous', caffeinePercent: 95 });
    expect(r.activeFraction).toBeCloseTo(600 / M1, 9);
    expect(r.activeFraction).toBeCloseTo(0.98932, 5);
    expect(mgOf(r, 'caffeine_anhydrous')).toBeCloseTo(100.033, 3);
    expect(mgOf(r, 'beetroot')).toBeCloseTo(0, 9);
    expect(totalMg(r)).toBeCloseTo(600, 9);
    expect(r.reductionReasons).toEqual(['capsule_fill']);
    expect(r.suggestedMode).toBe('balanced');
    // The caffeine is f × C1: the label value does not change C1 (114.2233 mg).
    expect(r.caffeinePerServingMg.max).toBeCloseTo((600 / M1) * 114.22334384858044, 9);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(113.004, 3);
  });
  test('matcha 0.5 % in light mode: the fill binds below the mode fraction (f = 0.23541), nothing suggested', () => {
    const r = withOverride({ ingredientId: 'matcha', caffeinePercent: 0.5 }, { mode: 'light' });
    expect(r.activeFraction).toBeCloseTo(0.2354077, 7);
    expect(r.reductionReasons).toEqual(['capsule_fill']);
    expect(r.suggestedMode).toBeNull();
    expect(r.warnings).toContain('fraction_reduced');
  });
  test('a caffeine % inside the sourced range is computed like the default (99.7 %, spec 12.6)', () => {
    const r = withOverride({ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99.7 });
    expect(r.perServing).toEqual(ok({}).perServing);
    expect(r.caffeinePerServingMg).toEqual(ok({}).caffeinePerServingMg);
    expect(r.labelValues).toEqual([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99.7 }]);
  });
  test('ginseng 4:1: mass 141.956 / 4, the filler grows by the difference, the UL counts root', () => {
    const r = ok({ confirmedDefaults: [], overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] });
    expect(mgOf(r, 'panax_ginseng')).toBeCloseTo(141.9558 / 4, 3);
    expect(mgOf(r, 'beetroot')).toBeCloseTo(141.9558 - 141.9558 / 4, 3);
    expect(r.recipeActives).toHaveLength(1);
    expect(r.recipeActives[0]).toMatchObject({ ingredientId: 'panax_ginseng', extractRatio: 4 });
    expect(r.recipeActives[0]!.mg).toBeCloseTo(35.489, 3);
    expect(r.recipeActives[0]!.rootEquivalentMg).toBeCloseTo(141.956, 3);
    expect(r.caffeinePerServingMg).toEqual(ok({}).caffeinePerServingMg);
  });
  test('guarana 30 % extract: the mass shrinks to 123.028 × 60 / 300, the caffeine is unchanged', () => {
    const r = withOverride({ ingredientId: 'guarana', caffeinePercent: 30 });
    expect(mgOf(r, 'guarana')).toBeCloseTo((123.0284 * 60) / 300, 3);
    expect(mgOf(r, 'beetroot')).toBeCloseTo(123.0284 - (123.0284 * 60) / 300, 3);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(114.223, 3);
    // Exact content: guarana contributes 7.382 mg at both ends, so the minimum rises.
    expect(r.caffeinePerServingMg.min).toBeCloseTo(97.3338 - 123.0284 * 0.011 + 123.0284 * 0.06, 3);
  });
  test('a label value never raises any active dose (every mode, every override bound)', () => {
    for (const mode of ['light', 'balanced', 'max'] as const) {
      const plain = ok({ mode });
      for (const o of [
        { ingredientId: 'caffeine_anhydrous', caffeinePercent: 100 },
        { ingredientId: 'matcha', caffeinePercent: 6 },
        { ingredientId: 'guarana', caffeinePercent: 50 },
      ]) {
        const r = withOverride(o, { mode });
        expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(plain.caffeinePerServingMg.max * (1 + 1e-12));
      }
    }
  });
  test('invalid overrides are reported, not computed', () => {
    expect(calculate({ ...baseInput, overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 120 }] }, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'out_of_range', ingredientId: 'caffeine_anhydrous' }],
    });
  });
  test('without a form choice for ginseng nothing is computed (spec 12.5)', () => {
    expect(calculate({ ...baseInput, confirmedDefaults: undefined }, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'form_choice_missing', ingredientId: 'panax_ginseng' }],
    });
  });
  test('an extract without a stated ratio is refused, not computed (spec 12.6)', () => {
    expect(calculate({ ...baseInput, confirmedDefaults: [], unknownExtracts: ['panax_ginseng'] }, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'unknown_extract', ingredientId: 'panax_ginseng' }],
    });
  });
  test('a base without an extract-ratio ingredient reports no recipe actives', () => {
    expect(ok({ baseId: 'strong', confirmedDefaults: [], mode: 'light' }).recipeActives).toEqual([]);
  });
});

describe('calculate: ULs limit servings per day', () => {
  const withUl = (id: string, ul: number) => {
    const data = structuredClone(fixtureDataset);
    data.bases.find((b) => b.id === 'easy')!.recipe.find((e) => e.ingredient === id)!.ulMgPerDay = ul;
    return data;
  };

  test('a binding ginseng UL: 300 / 141.956 → 2 servings', () => {
    expect(ok({}, withUl('panax_ginseng', 300)).maxServingsPerDay).toBe(2);
  });
  test('the ginseng UL counts root equivalents, not extract mass (4:1 → 35.5 mg would allow 3)', () => {
    const r = ok({ confirmedDefaults: [], overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] }, withUl('panax_ginseng', 300));
    expect(r.maxServingsPerDay).toBe(2);
  });
  test('a binding B6 UL: 7 / 3.785 → 1 serving, with the daily-limit warning', () => {
    const r = ok({}, withUl('vitamin_b6', 7));
    expect(r.maxServingsPerDay).toBe(1);
    expect(r.warnings).toContain('daily_limit_low');
  });
  test('a UL below one serving makes the blend unfeasible', () => {
    expect(calculate(baseInput, withUl('nicotinamide', 28))).toEqual({ kind: 'unfeasible', reason: 'daily_limit_below_one' });
  });
  test('the 400 mg daily caffeine cap (strong base balanced, 140.45 mg → 2)', () => {
    expect(ok({ baseId: 'strong', confirmedDefaults: [], mode: 'balanced' }).maxServingsPerDay).toBe(2);
  });
  test('a UL quotient just below a whole number rounds down', () => {
    // light: B6 1.89274 mg; UL 3 × that − 1e-9 → 2.
    const b6 = mgOf(ok({ mode: 'light' }), 'vitamin_b6')!;
    expect(ok({ mode: 'light' }, withUl('vitamin_b6', 3 * b6 - 1e-9)).maxServingsPerDay).toBe(2);
  });
});

describe('calculate: safety screen and validation', () => {
  test('any screening flag blocks, even with otherwise invalid input', () => {
    expect(calculate({ ...baseInput, weightKg: Number.NaN, screening: ['under_18'] }, fixtureDataset)).toEqual({
      kind: 'blocked',
      flags: ['under_18'],
    });
  });
  test('a non-array screening fails closed', () => {
    const input = { ...baseInput, screening: 'under_18' } as unknown as CalculatorInput;
    expect(calculate(input, fixtureDataset)).toEqual({ kind: 'blocked', flags: [] });
  });
  test('invalid input is reported, not computed', () => {
    expect(calculate({ ...baseInput, weightKg: 39.9 }, fixtureDataset)).toEqual({ kind: 'invalid', errors: [{ field: 'weightKg', code: 'out_of_range' }] });
  });
  test('modules are not offered in v3: a non-empty moduleIds is invalid (spec 14.5)', () => {
    expect(calculate({ ...baseInput, moduleIds: ['theanine'] }, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'moduleIds', code: 'unknown_id' }],
    });
  });
  test('a non-array moduleIds is an input error, not a crash', () => {
    const input = { ...baseInput, moduleIds: 'ginseng' } as unknown as CalculatorInput;
    expect(calculate(input, fixtureDataset)).toEqual({ kind: 'invalid', errors: [{ field: 'moduleIds', code: 'unknown_id' }] });
  });
});

describe('calculate: exact caps', () => {
  test('caps hold exactly over 20 000 pseudo-random inputs, and a reduction happens only when a cap would break', () => {
    let seed = 123456789;
    const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const modes = ['light', 'balanced', 'max'] as const;
    const tolerances = ['low', 'normal'] as const;
    const bases = ['easy', 'strong'] as const;
    let okCount = 0;
    let reduced = 0;
    for (let i = 0; i < 20000; i++) {
      const weightKg = 40 + next() * 110;
      const mode = modes[Math.floor(next() * 3)]!;
      const tolerance = tolerances[Math.floor(next() * 2)]!;
      const baseId = bases[Math.floor(next() * 2)]!;
      const confirmedDefaults = baseId === 'easy' ? ['panax_ginseng'] : [];
      const outcome = calculate({ ...baseInput, weightKg, mode, tolerance, baseId, confirmedDefaults }, fixtureDataset);
      if (outcome.kind !== 'ok') throw new Error(`unexpected ${outcome.kind}`);
      const { min, max } = outcome.result.caffeinePerServingMg;
      const limit = Math.min(200, 3 * weightKg * (tolerance === 'low' ? 0.7 : 1));
      if (max > limit || outcome.result.maxServingsPerDay * max > 400 || min > max) {
        throw new Error(`cap violated at ${weightKg} ${mode} ${tolerance}: ${min}..${max}, ${outcome.result.maxServingsPerDay}/day`);
      }
      if (outcome.result.activeFraction < outcome.result.requestedFraction) {
        reduced += 1;
        // Reduced only to the cap: the caffeine sits on the limit.
        expect(max).toBeCloseTo(limit, 9);
      }
      okCount += 1;
    }
    expect(okCount).toBe(20000);
    expect(reduced).toBeGreaterThan(100);
  });

  // Review I2: a throw here would crash the island. Both data faults fail closed instead, as an input
  // error the outcome view renders, the same outcome as the non-finite guard.
  test('inverted caffeine content data (min > max) fails closed without throwing', () => {
    const data = structuredClone(fixtureDataset);
    data.ingredients.find((i) => i.id === 'matcha')!.caffeineMgPerG = { min: 500, max: 35 }; // bypasses the schema
    expect(calculate({ ...baseInput, mode: 'light' }, data)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'out_of_range' }],
    });
  });

  test('a caffeine cap the reduction cannot meet fails closed without throwing', () => {
    // Inconsistent data: the anhydrous caffeine maximum doubles on every read, so each recomputed
    // serving has more caffeine than the one the fraction was reduced for, and the cap never holds.
    const data = structuredClone(fixtureDataset);
    let reads = 0;
    const content = { min: 985 } as { min: number; max: number };
    Object.defineProperty(content, 'max', { get: () => 1015 * 2 ** reads++, enumerable: true });
    data.ingredients.find((i) => i.id === 'caffeine_anhydrous')!.caffeineMgPerG = content; // bypasses the schema
    expect(calculate({ ...baseInput, weightKg: 40, tolerance: 'low' }, data)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'out_of_range' }],
    });
    expect(reads).toBeGreaterThan(2);
  });
});

describe('maxWholeUnits', () => {
  test.each([
    [0.3, 0.1, 10, 2],
    [4.2, 1.4, 10, 3],
    [400, 1e-14, 3, 3],
    [400, 5e-324, 3, 3],
    [1, 500, 3, 0],
  ])('maxWholeUnits(%s, %s, %s) = %s', (limit, perUnit, cap, expected) => {
    expect(maxWholeUnits(limit, perUnit, cap)).toBe(expected);
  });
});

describe('calculate: label values are read once, from own properties (review M1)', () => {
  test('a getter cannot pass validation with one value and compute with another', () => {
    let reads = 0;
    const entry = {
      ingredientId: 'caffeine_anhydrous',
      get caffeinePercent() {
        reads += 1;
        return reads <= 2 ? 99 : 1;
      },
    };
    const r = ok({ overrides: [entry as { ingredientId: string; caffeinePercent: number }] });
    expect(reads).toBe(1);
    // The validated 99 % lies inside the sourced range, so the default mass applies (spec 12.6).
    expect(mgOf(r, 'caffeine_anhydrous')).toBeCloseTo(94.637, 3);
    expect(r.labelValues).toStrictEqual([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99 }]);
  });

  test('labelValues are plain copies without foreign keys', () => {
    const entry = { ingredientId: 'caffeine_anhydrous', caffeinePercent: 99, note: 'x' };
    const r = ok({ overrides: [entry] });
    expect(r.labelValues).toStrictEqual([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99 }]);
    expect(r.labelValues[0]).not.toBe(entry);
  });

  test('a polluted Object.prototype cannot supply a label value', () => {
    const proto = Object.prototype as Record<string, unknown>;
    proto.caffeinePercent = 99;
    try {
      expect(calculate({ ...baseInput, overrides: [{ ingredientId: 'caffeine_anhydrous' }] }, fixtureDataset)).toEqual({
        kind: 'invalid',
        errors: [{ field: 'overrides', code: 'not_overridable', ingredientId: 'caffeine_anhydrous' }],
      });
    } finally {
      delete proto.caffeinePercent;
    }
  });
});

describe('calculate: validates and computes one snapshot (review F2)', () => {
  const plainOk = (input: CalculatorInput) => {
    const outcome = calculate(input, fixtureDataset);
    expect(outcome.kind).toBe('ok');
    return outcome;
  };

  test('a species subclass whose find returns NaN cannot reach the computation', () => {
    class FindNaN<T> extends Array<T> {
      override find(): any {
        return { ingredientId: 'caffeine_anhydrous', caffeinePercent: Number.NaN };
      }
    }
    const overrides = new FindNaN<IngredientOverride>();
    overrides.push({ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99 });
    const expected = plainOk({ ...baseInput, overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99 }] });
    expect(calculate({ ...baseInput, overrides }, fixtureDataset)).toEqual(expected);
  });

  test('an own map that yields a NaN-returning find cannot reach the computation', () => {
    const g = { ...baseInput, confirmedDefaults: [] };
    const overrides = [{ ingredientId: 'panax_ginseng', extractRatio: 4 }];
    let mapCalls = 0;
    Object.defineProperty(overrides, 'map', {
      value: () => {
        mapCalls += 1;
        return Object.assign([{ ingredientId: 'panax_ginseng', extractRatio: 4 }], {
          find: () => ({ ingredientId: 'panax_ginseng', extractRatio: Number.NaN }),
        });
      },
    });
    const expected = plainOk({ ...g, overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] });
    expect(calculate({ ...g, overrides }, fixtureDataset)).toEqual(expected);
    expect(mapCalls).toBe(0);
  });

  test('a weightKg getter that returns 80 and then NaN is read once', () => {
    let reads = 0;
    const input = {
      ...baseInput,
      get weightKg() {
        reads += 1;
        return reads === 1 ? 80 : Number.NaN;
      },
    };
    const outcome = calculate(input, fixtureDataset);
    expect(reads).toBe(1);
    expect(outcome).toEqual(plainOk(baseInput));
  });

  test('a moduleIds getter cannot swap a validated list for an unknown id', () => {
    let reads = 0;
    const input = {
      ...baseInput,
      get moduleIds() {
        reads += 1;
        return reads === 1 ? [] : ['nope'];
      },
    };
    expect(calculate(input, fixtureDataset)).toEqual(plainOk(baseInput));
    expect(reads).toBe(1);
  });

  test('a non-finite amount fails closed instead of returning ok', () => {
    // Schema-valid but extreme data: a 1.7e308 mg capsule of almost only nicotinamide (no UL in this recipe); the batch overflows to Infinity.
    const data = structuredClone(fixtureDataset);
    data.capsules.find((c) => c.id === '00')!.fillMg = 1.7e308;
    data.bases.find((b) => b.id === 'strong')!.recipe = [
      { ingredient: 'caffeine_anhydrous', mg: 5e-324 },
      { ingredient: 'nicotinamide', mg: 1 },
    ];
    expect(calculate({ ...baseInput, baseId: 'strong', confirmedDefaults: [] }, data)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'out_of_range' }],
    });
  });
});

describe('calculate: batch rounding never raises a daily intake (review F1)', () => {
  const binding = () => {
    const data = structuredClone(fixtureDataset);
    const recipe = data.bases.find((b) => b.id === 'easy')!.recipe;
    recipe.find((e) => e.ingredient === 'panax_ginseng')!.ulMgPerDay = 300; // 300 / 141.956 → 2
    recipe.find((e) => e.ingredient === 'vitamin_b6')!.ulMgPerDay = 8; // 8 / 3.785 → 2
    return data;
  };

  test('ginseng 4:1 in a batch of 10 is floored to 0.354 g, not rounded up to 0.355 g', () => {
    // 35.4890 mg × 10 = 354.890 mg. Daily root equivalent: 354 / 10 × 4 × 2 = 283.2 mg ≤ 300.
    const r = ok({ batchServings: 10, confirmedDefaults: [], overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] }, binding());
    expect(r.maxServingsPerDay).toBe(2);
    expect(gramsOf(r, 'panax_ginseng')).toBe(0.354);
    expect(((gramsOf(r, 'panax_ginseng')! * 1000) / 10) * 4 * 2).toBeLessThanOrEqual(300);
  });

  test('B6 in a batch of 13 is floored to the mg (3.7855 × 13 = 49.21 mg → 0.049 g)', () => {
    const r = ok({ batchServings: 13 }, binding());
    expect(gramsOf(r, 'vitamin_b6')).toBe(0.049);
    expect(((gramsOf(r, 'vitamin_b6')! * 1000) / 13) * r.maxServingsPerDay).toBeLessThanOrEqual(8);
  });

  test('from 1 g up an active is floored to 0.01 g (matcha max, batch 100: 20.82019 g → 20.82 g)', () => {
    expect(gramsOf(ok({}), 'matcha')).toBe(20.82);
  });
});
