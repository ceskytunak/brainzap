import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import { calculate, maxWholeUnits } from './calculate';
import { FILL_FACTOR, MG_PER_KG } from './constants';
import type { CalculatorInput, CalculatorResult, IngredientOverride } from './types';

const baseInput: CalculatorInput = {
  weightKg: 80,
  mode: 'balanced',
  tolerance: 'normal',
  screening: [],
  baseId: 'easy',
  moduleIds: [],
  capsuleSize: '00',
  batchServings: 100,
};

function ok(input: Partial<CalculatorInput>): CalculatorResult {
  const outcome = calculate({ ...baseInput, ...input }, fixtureDataset);
  if (outcome.kind !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(outcome)}`);
  return outcome.result;
}

const mgOf = (r: CalculatorResult, id: string) => r.perServing.find((a) => a.ingredientId === id)?.mg;

describe('calculate: worked example (80 kg, balanced, normal tolerance, 00, no modules)', () => {
  // Expected values computed by hand from the fixture data, not from this code:
  // target 1.75 × 80 = 140 mg; anhydrous 140 × 0.9 / 1015 g; matcha 140 × 0.05 / 35 g; guarana 140 × 0.05 / 60 g.
  const r = ok({});

  test('caffeine target', () => expect(r.caffeineTargetMg).toBeCloseTo(140, 9));
  test('masses per serving', () => {
    expect(mgOf(r, 'caffeine_anhydrous')).toBeCloseTo(124.1379, 3);
    expect(mgOf(r, 'matcha')).toBeCloseTo(200, 6);
    expect(mgOf(r, 'guarana')).toBeCloseTo(116.6667, 3);
  });
  test('caffeine range uses the lower content bound for min and hits the target at max', () => {
    expect(r.caffeinePerServingMg.max).toBeCloseTo(140, 9);
    expect(r.caffeinePerServingMg.min).toBeCloseTo(129.1925, 3);
  });
  test('two 00 capsules, the rest filled with beetroot', () => {
    expect(r.capsulesPerServing).toBe(2);
    expect(mgOf(r, 'beetroot')).toBeCloseTo(327.1913, 3);
    expect(r.perCapsule.find((a) => a.ingredientId === 'matcha')?.mg).toBeCloseTo(100, 6);
  });
  test('batch of 100 servings, caffeine rounded down to 0.01 g', () => {
    expect(r.batchCapsules).toBe(200);
    expect(r.batch.find((b) => b.ingredientId === 'caffeine_anhydrous')?.grams).toBe(12.41);
    expect(r.batch.find((b) => b.ingredientId === 'matcha')?.grams).toBe(20);
    // guarana 11.667 g is floored (nearest rounding would give 11.67); the filler rounds to nearest.
    expect(r.batch.find((b) => b.ingredientId === 'guarana')?.grams).toBe(11.66);
    expect(r.batch.find((b) => b.ingredientId === 'beetroot')?.grams).toBe(32.72);
  });
  test('daily limit follows the 400 mg cap (400 / 140 = 2.86 → 2)', () => {
    expect(r.maxServingsPerDay).toBe(2);
  });
  test('only the dilution warning', () => expect(r.warnings).toEqual(['geometric_dilution']));
});

describe('calculate: caps and modes', () => {
  test('max mode at 120 kg is capped at 200 mg and warns', () => {
    const r = ok({ weightKg: 120, mode: 'max' });
    expect(r.caffeineTargetMg).toBe(200);
    expect(r.warnings).toContain('max_mode');
    expect(r.maxServingsPerDay).toBe(2);
  });
  test('max mode at 55 kg is 3 mg/kg = 165 mg', () => expect(ok({ weightKg: 55, mode: 'max' }).caffeineTargetMg).toBeCloseTo(165, 9));
  test('light mode at 55 kg with low tolerance = 38.5 mg', () =>
    expect(ok({ weightKg: 55, mode: 'light', tolerance: 'low' }).caffeineTargetMg).toBeCloseTo(38.5, 9));
  test('light mode carries more filler per capsule than max mode (55 kg, 00)', () => {
    // light: 38.5 mg → actives 0.31 ml → 1 capsule; max: 165 mg → actives 1.31 ml → 2 capsules.
    const light = ok({ weightKg: 55, mode: 'light', tolerance: 'low' });
    const max = ok({ weightKg: 55, mode: 'max' });
    expect(light.capsulesPerServing).toBe(1);
    expect(max.capsulesPerServing).toBe(2);
    const fillerPerCapsule = (r: CalculatorResult) => r.perCapsule.find((a) => a.ingredientId === 'beetroot')?.mg ?? 0;
    expect(fillerPerCapsule(light)).toBeGreaterThan(fillerPerCapsule(max));
  });
});

describe('calculate: modules', () => {
  test('module ingredients are added at their fixed dose', () => {
    expect(mgOf(ok({ moduleIds: ['b_vitamins'] }), 'vitamin_b6')).toBe(1.4);
  });
  // Bacopa 500 mg at 0.5 g/ml adds 1.0 ml; balanced 80 kg actives 1.1151 ml → 2.1151 ml.
  // 00: 2.1151 / 0.855 = 2.47 → 3 capsules; 0: 2.1151 / 0.612 = 3.46 → 4 capsules.
  test('bacopa with balanced at 80 kg fits three 00 capsules', () => {
    expect(ok({ moduleIds: ['bacopa'] }).capsulesPerServing).toBe(3);
  });
  test('bacopa with balanced at 80 kg does not fit 0 capsules', () => {
    expect(calculate({ ...baseInput, moduleIds: ['bacopa'], capsuleSize: '0' }, fixtureDataset)).toEqual({
      kind: 'unfeasible',
      reason: 'too_many_capsules',
      capsulesNeeded: 4,
    });
  });
  test('a module UL lowers the daily limit', () => {
    const data = structuredClone(fixtureDataset);
    data.modules[0]!.ingredients[0]!.ulMgPerDay = 1.4;
    const outcome = calculate({ ...baseInput, moduleIds: ['b_vitamins'] }, data);
    expect(outcome.kind === 'ok' && outcome.result.maxServingsPerDay).toBe(1);
    expect(outcome.kind === 'ok' && outcome.result.warnings).toContain('daily_limit_low');
  });
  test('a module dose above its UL makes the blend unfeasible', () => {
    const data = structuredClone(fixtureDataset);
    data.modules[0]!.ingredients[0]!.ulMgPerDay = 1;
    expect(calculate({ ...baseInput, moduleIds: ['b_vitamins'] }, data)).toEqual({ kind: 'unfeasible', reason: 'daily_limit_below_one' });
  });
});

describe('calculate: safety screen and validation', () => {
  test('any screening flag blocks, even with otherwise invalid input', () => {
    expect(calculate({ ...baseInput, weightKg: Number.NaN, screening: ['under_18'] }, fixtureDataset)).toEqual({
      kind: 'blocked',
      flags: ['under_18'],
    });
  });
  test('invalid input is reported, not computed', () => {
    const outcome = calculate({ ...baseInput, weightKg: 39.9 }, fixtureDataset);
    expect(outcome).toEqual({ kind: 'invalid', errors: [{ field: 'weightKg', code: 'out_of_range' }] });
  });
});

describe('calculate: exact caps', () => {
  test('76.1904762 kg balanced allows 2 servings a day, not 3 (3 × 133.33333335 > 400)', () => {
    expect(ok({ weightKg: 76.1904762 }).maxServingsPerDay).toBe(2);
  });

  test('caps hold exactly over 20 000 pseudo-random inputs', () => {
    let seed = 123456789;
    const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const modes = ['light', 'balanced', 'max'] as const;
    const tolerances = ['low', 'normal'] as const;
    for (let i = 0; i < 20000; i++) {
      const weightKg = 40 + next() * 110;
      const mode = modes[Math.floor(next() * 3)]!;
      const tolerance = tolerances[Math.floor(next() * 2)]!;
      const r = ok({ weightKg, mode, tolerance });
      const { min, max } = r.caffeinePerServingMg;
      if (max > 3 * weightKg || max > 200 || r.maxServingsPerDay * max > 400 || min > max) {
        throw new Error(`cap violated at ${weightKg} ${mode} ${tolerance}: ${min}..${max}, ${r.maxServingsPerDay}/day`);
      }
    }
  });

  test('51.489002804 kg max mode stays at or below 3 mg/kg', () => {
    const r = ok({ weightKg: 51.489002804, mode: 'max' });
    expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(3 * 51.489002804);
  });

  test('shares summing to 1 + 9e-10 cannot push caffeine above the cap', () => {
    const data = structuredClone(fixtureDataset);
    data.bases[0]!.caffeineShare[0]!.share = 0.9 + 9e-10;
    const outcome = calculate({ ...baseInput, weightKg: 120, mode: 'max' }, data);
    if (outcome.kind !== 'ok') throw new Error('expected ok');
    expect(outcome.result.caffeinePerServingMg.max).toBeLessThanOrEqual(200);
    expect(outcome.result.caffeinePerServingMg.min).toBeLessThanOrEqual(outcome.result.caffeinePerServingMg.max);
    // Independent of the reported range: the real caffeine at the upper content bounds.
    let realMax = 0;
    for (const line of outcome.result.perServing) {
      const source = data.ingredients.find((i) => i.id === line.ingredientId);
      if (source?.role === 'caffeine_source') realMax += (line.mg / 1000) * source.caffeineMgPerG!.max;
    }
    expect(realMax).toBeLessThanOrEqual(200 * (1 + 1e-12));
  });

  test('inverted caffeine content data (min > max) throws instead of hiding the error', () => {
    const data = structuredClone(fixtureDataset);
    data.ingredients.find((i) => i.id === 'matcha')!.caffeineMgPerG = { min: 500, max: 35 }; // bypasses the schema
    expect(() => calculate(baseInput, data)).toThrow('caffeine min exceeds max: invalid data');
  });
});

describe('calculate: pinned rules', () => {
  test('geometric_dilution depends on the >= 500 mg/g threshold', () => {
    const data = structuredClone(fixtureDataset);
    data.bases.push({
      ...structuredClone(data.bases[0]!),
      id: 'herbal',
      caffeineShare: [
        { ingredient: 'matcha', share: 0.5 },
        { ingredient: 'guarana', share: 0.5 },
      ],
    });
    // Low dose so the weak herbal sources still fit in the capsules.
    const light = { ...baseInput, weightKg: 40, mode: 'light', tolerance: 'low', baseId: 'herbal' } as const;
    const herbal = calculate(light, data);
    expect(herbal.kind).toBe('ok');
    expect(herbal.kind === 'ok' && herbal.result.warnings).not.toContain('geometric_dilution');

    data.ingredients.find((i) => i.id === 'matcha')!.caffeineMgPerG = { min: 400, max: 500 };
    const strong = calculate(light, data);
    expect(strong.kind).toBe('ok');
    expect(strong.kind === 'ok' && strong.result.warnings).toContain('geometric_dilution');
  });

  test('practical ceiling: 40 kg light low tolerance (28 mg) allows 3 servings', () => {
    const r = ok({ weightKg: 40, mode: 'light', tolerance: 'low' });
    expect(r.caffeineTargetMg).toBeCloseTo(28, 9);
    expect(r.maxServingsPerDay).toBe(3);
  });

  test('the filler row is always present', () => {
    const r = ok({ weightKg: 40, mode: 'light', tolerance: 'low' });
    expect(r.perServing.some((a) => a.ingredientId === 'beetroot')).toBe(true);
    expect(r.batch.some((b) => b.ingredientId === 'beetroot')).toBe(true);
  });

  test('a non-array screening fails closed', () => {
    const input = { ...baseInput, screening: 'under_18' } as unknown as CalculatorInput;
    expect(calculate(input, fixtureDataset)).toEqual({ kind: 'blocked', flags: [] });
  });

  test('a non-array moduleIds is an input error, not a crash', () => {
    const input = { ...baseInput, moduleIds: 'ginseng' } as unknown as CalculatorInput;
    expect(calculate(input, fixtureDataset)).toEqual({ kind: 'invalid', errors: [{ field: 'moduleIds', code: 'unknown_id' }] });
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

describe('calculate: boundaries', () => {
  test('a tiny module dose terminates and is capped by the practical ceiling', () => {
    const data = structuredClone(fixtureDataset);
    const entry = data.modules[0]!.ingredients[0]!;
    entry.mgPerServing = 1e-14;
    entry.ulMgPerDay = 400;
    const outcome = calculate({ ...baseInput, weightKg: 40, mode: 'light', moduleIds: ['b_vitamins'] }, data);
    expect(outcome.kind).toBe('ok');
  }, 2000);

  test('a UL quotient just below a whole number rounds down', () => {
    const data = structuredClone(fixtureDataset);
    data.modules[0]!.ingredients[0]!.ulMgPerDay = 2.8 - 1e-12;
    const outcome = calculate({ ...baseInput, weightKg: 40, mode: 'light', moduleIds: ['b_vitamins'] }, data);
    expect(outcome.kind === 'ok' && outcome.result.maxServingsPerDay).toBe(1);
  });

  test('actives that exactly fill one capsule give one capsule and no filler', () => {
    const cap = fixtureDataset.capsules.find((c) => c.id === '00')!.volumeMl * FILL_FACTOR;
    const base = fixtureDataset.bases[0]!;
    // ml of actives per mg of target caffeine, derived from the fixture rather than hard-coded.
    const mlPerTargetMg = base.caffeineShare.reduce((sum, { ingredient, share }) => {
      const item = fixtureDataset.ingredients.find((i) => i.id === ingredient)!;
      return sum + (share / item.caffeineMgPerG!.max / item.bulkDensityGPerMl);
    }, 0);
    // If float noise lands just above capacity (giving 2 capsules), step down by 1e-9 kg.
    let weightKg = cap / mlPerTargetMg / MG_PER_KG.balanced;
    if (ok({ weightKg }).capsulesPerServing !== 1) weightKg -= 1e-9;
    const r = ok({ weightKg });
    expect(r.capsulesPerServing).toBe(1);
    expect(mgOf(r, 'beetroot') ?? 0).toBeLessThan(1e-6);
  });
});

describe('calculate: fixed actives and overrides (spec 12)', () => {
  // Ginseng needs an explicit form choice (spec 12.5); these tests confirm the default powder unless they override it.
  const g: CalculatorInput = { ...baseInput, baseId: 'with_ginseng', confirmedDefaults: ['panax_ginseng'] };

  test('ginseng sits in every serving at its fixed dose (80 kg balanced, 00)', () => {
    const r = ok(g);
    const mg = (id: string) => r.perServing.find((a) => a.ingredientId === id)!.mg;
    expect(r.caffeineTargetMg).toBeCloseTo(140, 9);
    expect(mg('caffeine_anhydrous')).toBeCloseTo(137.931, 3);
    expect(mg('panax_ginseng')).toBeCloseTo(400, 9);
    expect(r.capsulesPerServing).toBe(2);
    expect(mg('beetroot')).toBeCloseTo(261.956, 3);
    expect(r.fixedActives).toEqual([{ ingredientId: 'panax_ginseng', mg: 400, rootEquivalentMg: 400, extractRatio: 1 }]);
    expect(r.maxServingsPerDay).toBe(2);
    expect(r.labelValues).toEqual([]);
  });

  test('the ginseng dose is the same in every mode', () => {
    for (const mode of ['light', 'balanced', 'max'] as const) {
      expect(ok({ ...g, mode }).fixedActives[0]!.rootEquivalentMg).toBe(400);
    }
  });

  test('an extract ratio shrinks the mass, not the dose (4:1 → 100 mg, one capsule)', () => {
    const r = ok({ ...g, confirmedDefaults: [], overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] });
    expect(r.fixedActives).toEqual([{ ingredientId: 'panax_ginseng', mg: 100, rootEquivalentMg: 400, extractRatio: 4 }]);
    expect(r.capsulesPerServing).toBe(1);
    expect(r.perServing.find((a) => a.ingredientId === 'beetroot')!.mg).toBeCloseTo(158.373, 3);
    expect(r.labelValues).toEqual([{ ingredientId: 'panax_ginseng', extractRatio: 4 }]);
  });

  // Spec 12.6: a label value inside the sourced range (anhydrous 985–1015 mg/g) is computed like the
  // default path, with the range maximum; only a value outside the range is taken as exact.
  test('a caffeine % inside the sourced range is computed with the sourced maximum (99.7 %)', () => {
    const r = ok({ ...g, overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99.7 }] });
    // 140 mg / 1015 mg/g = 0.137931 g = 137.931 mg, the same as the default path (not 140 / 0.997 = 140.4213 mg).
    expect(r.perServing.find((a) => a.ingredientId === 'caffeine_anhydrous')!.mg).toBeCloseTo(137.931, 3);
    expect(r.perServing).toEqual(ok(g).perServing);
    // min: 0.137931 g × 985 mg/g = 135.8621 mg; max: 0.137931 g × 1015 mg/g = 140 mg.
    expect(r.caffeinePerServingMg.min).toBeCloseTo(135.8621, 3);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(140, 9);
    expect(r.labelValues).toEqual([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99.7 }]);
  });

  test('a caffeine % at the inclusive lower bound of the sourced range uses the maximum (98.5 %)', () => {
    const r = ok({ ...g, overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 98.5 }] });
    // 140 / 1015 g = 137.931 mg; taken as exact it would be 140 / 0.985 = 142.132 mg.
    expect(r.perServing.find((a) => a.ingredientId === 'caffeine_anhydrous')!.mg).toBeCloseTo(137.931, 3);
  });

  test('a caffeine % outside the sourced range is taken as exact: min = max = target (95 %)', () => {
    const r = ok({ ...g, overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 95 }] });
    // 140 mg / 950 mg/g = 0.147368 g = 147.368 mg.
    expect(r.perServing.find((a) => a.ingredientId === 'caffeine_anhydrous')!.mg).toBeCloseTo(147.368, 3);
    expect(r.caffeinePerServingMg.min).toBeCloseTo(140, 9);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(140, 9);
  });

  test('the fixed-active UL limits servings per day (800 mg root → 2000 / 800 → 2)', () => {
    const data = structuredClone(fixtureDataset);
    data.bases.find((b) => b.id === 'with_ginseng')!.fixedActives![0]!.mgPerServing = 800;
    const outcome = calculate({ ...g, weightKg: 40, mode: 'light' }, data);
    expect(outcome.kind).toBe('ok');
    if (outcome.kind === 'ok') {
      // Caffeine alone would allow the practical ceiling of 3 (40 mg per serving).
      expect(outcome.result.maxServingsPerDay).toBe(2);
      expect(outcome.result.capsulesPerServing).toBe(3);
    }
  });

  test('a UL is enforced on the summed dose against the smallest UL when two modules share an ingredient', () => {
    // A fixed active may not appear in a module (spec 12.5), so two modules share vitamin B6 instead.
    const data = structuredClone(fixtureDataset);
    data.modules.push({ ...structuredClone(data.modules[0]!), id: 'b_extra', ingredients: [{ ingredient: 'vitamin_b6', mgPerServing: 2, ulMgPerDay: 8 }] });
    // 1.4 mg + 2 mg = 3.4 mg per serving. Smallest UL: 8 / 3.4 = 2.35 → 2.
    // Each entry alone: 12 / 1.4 and 8 / 2 → 3 (capped); summed against the larger UL: 12 / 3.4 → 3.
    // Caffeine alone (40 kg light, 40 mg) allows the ceiling of 3, so only summing with the smallest UL gives 2.
    const outcome = calculate({ ...baseInput, weightKg: 40, mode: 'light', moduleIds: ['b_vitamins', 'b_extra'] }, data);
    expect(outcome.kind).toBe('ok');
    if (outcome.kind === 'ok') expect(outcome.result.maxServingsPerDay).toBe(2);
  });

  test('dilution warning follows the effective content', () => {
    const data = structuredClone(fixtureDataset);
    data.bases.push({ id: 'guarana_only', name: { cs: 'G' }, filler: 'beetroot', caffeineShare: [{ ingredient: 'guarana', share: 1 }], status: 'approved', sources: data.bases[0]!.sources });
    const input: CalculatorInput = { ...baseInput, baseId: 'guarana_only', weightKg: 40, mode: 'light', tolerance: 'low' };
    const plain = calculate(input, data);
    const extract = calculate({ ...input, overrides: [{ ingredientId: 'guarana', caffeinePercent: 50 }] }, data);
    expect(plain.kind === 'ok' && plain.result.warnings.includes('geometric_dilution')).toBe(false);
    expect(extract.kind === 'ok' && extract.result.warnings.includes('geometric_dilution')).toBe(true);
  });

  test('invalid overrides are reported, not computed', () => {
    expect(calculate({ ...g, overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 120 }] }, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'out_of_range', ingredientId: 'caffeine_anhydrous' }],
    });
  });

  test('without a form choice for ginseng nothing is computed (spec 12.5)', () => {
    expect(calculate({ ...g, confirmedDefaults: undefined }, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'form_choice_missing', ingredientId: 'panax_ginseng' }],
    });
  });

  test('an extract without a stated ratio is refused, not computed (spec 12.6)', () => {
    expect(calculate({ ...g, confirmedDefaults: [], unknownExtracts: ['panax_ginseng'] }, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'unknown_extract', ingredientId: 'panax_ginseng' }],
    });
  });

  test('bases without fixed actives report none', () => {
    expect(ok(baseInput).fixedActives).toEqual([]);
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
    // The validated 99 % lies inside the sourced 985–1015 mg/g, so the maximum applies (spec 12.6):
    // 140 mg × 0.9 / 1015 mg/g = 124.1379 mg. The second read (1 %) would have given 140 × 0.9 / 10 g.
    expect(mgOf(r, 'caffeine_anhydrous')).toBeCloseTo(124.1379, 3);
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
  const g: CalculatorInput = { ...baseInput, baseId: 'with_ginseng' };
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
    // Computed from the validated 99 %, exactly as for a plain array; never ok with NaN.
    expect(calculate({ ...baseInput, overrides }, fixtureDataset)).toEqual(expected);
  });

  test('an own map that yields a NaN-returning find cannot reach the computation', () => {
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
    // Schema-valid but extreme data: 1.7e308 mg per serving fits by volume, the batch overflows to Infinity.
    const data = structuredClone(fixtureDataset);
    data.ingredients.find((i) => i.id === 'vitamin_b6')!.bulkDensityGPerMl = 1e308;
    const entry = data.modules.find((m) => m.id === 'b_vitamins')!.ingredients[0]!;
    entry.mgPerServing = 1.7e308;
    delete entry.ulMgPerDay;
    expect(calculate({ ...baseInput, moduleIds: ['b_vitamins'] }, data)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'out_of_range' }],
    });
  });
});

describe('calculate: batch rounding never raises a daily intake (review F1)', () => {
  // ULs that bind at 2 servings a day; 40 kg light = 40 mg caffeine, so caffeine alone allows 3.
  const binding = () => {
    const data = structuredClone(fixtureDataset);
    data.bases.find((b) => b.id === 'with_ginseng')!.fixedActives![0]!.ulMgPerDay = 800;
    data.modules.find((m) => m.id === 'b_vitamins')!.ingredients[0]!.ulMgPerDay = 2.8;
    return data;
  };
  const light: CalculatorInput = { ...baseInput, weightKg: 40, mode: 'light' };
  const run = (input: CalculatorInput, data = binding()) => {
    const outcome = calculate(input, data);
    if (outcome.kind !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(outcome)}`);
    return outcome.result;
  };
  const gramsOf = (r: CalculatorResult, id: string) => r.batch.find((b) => b.ingredientId === id)?.grams;

  test('B6 in a batch of 13 is floored to 0.018 g, not rounded up to 0.02 g', () => {
    // 1.4 mg × 13 = 18.2 mg = 0.0182 g; below 1 g the step is 0.001 g → 0.018 g.
    // Daily: 18 mg / 13 × 2 = 2.769 mg ≤ 2.8 (0.02 g would give 20 / 13 × 2 = 3.077 mg).
    const r = run({ ...light, moduleIds: ['b_vitamins'], batchServings: 13 });
    expect(r.maxServingsPerDay).toBe(2);
    expect(gramsOf(r, 'vitamin_b6')).toBe(0.018);
    expect(((gramsOf(r, 'vitamin_b6')! * 1000) / 13) * 2).toBeLessThanOrEqual(2.8);
  });

  test('ginseng 7:1 in a batch of 12 is floored to 0.685 g, not rounded up to 0.69 g', () => {
    // 400 / 7 mg × 12 = 685.714 mg = 0.685714 g → 0.685 g.
    // Daily root equivalent: 685 / 12 × 7 × 2 = 799.17 mg ≤ 800 (0.69 g would give 805 mg).
    const r = run({ ...light, baseId: 'with_ginseng', batchServings: 12, overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 7 }] });
    expect(r.maxServingsPerDay).toBe(2);
    expect(gramsOf(r, 'panax_ginseng')).toBe(0.685);
    expect(((gramsOf(r, 'panax_ginseng')! * 1000) / 12) * 7 * 2).toBeLessThanOrEqual(800);
  });

  test('from 1 g up an active is floored to 0.01 g (ginseng 6:1, batch 100: 6.6667 g → 6.66 g)', () => {
    // 400 / 6 mg × 100 = 6666.67 mg = 6.66667 g; round-to-nearest would give 6.67 g.
    const r = run({ ...baseInput, baseId: 'with_ginseng', overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 6 }] }, fixtureDataset);
    expect(gramsOf(r, 'panax_ginseng')).toBe(6.66);
  });

  test('extract ratio and a binding UL: 4:1, UL 800, 400 mg root → 2 servings (review F7)', () => {
    // The UL counts 400 mg root per serving: 800 / 400 = 2. The physical 100 mg would wrongly allow 3.
    const r = run({ ...light, baseId: 'with_ginseng', overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] });
    expect(r.fixedActives).toEqual([{ ingredientId: 'panax_ginseng', mg: 100, rootEquivalentMg: 400, extractRatio: 4 }]);
    expect(r.maxServingsPerDay).toBe(2);
  });
});
