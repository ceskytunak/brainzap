import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import { calculate } from './calculate';
import type { CalculatorInput, CalculatorResult } from './types';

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
  });
  test('daily limit is the practical ceiling of 3 (400 / 140 = 2.86 → 2)', () => {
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
  test('ginseng with max at 80 kg fits three 00 capsules', () => {
    expect(ok({ mode: 'max', moduleIds: ['ginseng'] }).capsulesPerServing).toBe(3);
  });
  test('ginseng with max at 80 kg does not fit 0 capsules', () => {
    expect(calculate({ ...baseInput, mode: 'max', moduleIds: ['ginseng'], capsuleSize: '0' }, fixtureDataset)).toEqual({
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
