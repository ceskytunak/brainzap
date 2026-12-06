import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import type { CalculatorInput } from './types';
import { validateInput } from './validate';

const valid: CalculatorInput = {
  weightKg: 80,
  mode: 'balanced',
  tolerance: 'normal',
  screening: [],
  baseId: 'easy',
  moduleIds: [],
  capsuleSize: '00',
  batchServings: 100,
};
const errorsFor = (patch: Partial<CalculatorInput> | Record<string, unknown>) =>
  validateInput({ ...valid, ...patch } as CalculatorInput, fixtureDataset);

describe('validateInput', () => {
  test('a valid input has no errors', () => expect(errorsFor({})).toEqual([]));

  test.each([40, 150])('weight %d kg is accepted (boundary)', (weightKg) => expect(errorsFor({ weightKg })).toEqual([]));
  test.each([39.99, 150.01, 0, -80, Number.NaN, Number.POSITIVE_INFINITY])('weight %d is rejected', (weightKg) =>
    expect(errorsFor({ weightKg })).toEqual([{ field: 'weightKg', code: 'out_of_range' }]),
  );

  test.each([10, 200])('batch %d is accepted (boundary)', (batchServings) => expect(errorsFor({ batchServings })).toEqual([]));
  test.each([9, 201])('batch %d is out of range', (batchServings) =>
    expect(errorsFor({ batchServings })).toEqual([{ field: 'batchServings', code: 'out_of_range' }]),
  );
  test('fractional batch is rejected', () =>
    expect(errorsFor({ batchServings: 10.5 })).toEqual([{ field: 'batchServings', code: 'not_integer' }]),
  );

  test('unknown ids are rejected', () => {
    expect(errorsFor({ mode: 'turbo' })).toEqual([{ field: 'mode', code: 'unknown_id' }]);
    expect(errorsFor({ mode: 'toString' })).toEqual([{ field: 'mode', code: 'unknown_id' }]);
    expect(errorsFor({ tolerance: 'high' })).toEqual([{ field: 'tolerance', code: 'unknown_id' }]);
    expect(errorsFor({ baseId: 'evo' })).toEqual([{ field: 'baseId', code: 'unknown_id' }]);
    expect(errorsFor({ capsuleSize: '000' })).toEqual([{ field: 'capsuleSize', code: 'unknown_id' }]);
    expect(errorsFor({ moduleIds: ['nope'] })).toEqual([{ field: 'moduleIds', code: 'unknown_id' }]);
  });
  test('duplicate modules are rejected', () =>
    expect(errorsFor({ moduleIds: ['ginseng', 'ginseng'] })).toEqual([{ field: 'moduleIds', code: 'duplicate' }]),
  );
});

describe('validateInput: overrides (spec 12.2)', () => {
  const g = { ...valid, baseId: 'with_ginseng' };
  const codes = (overrides: unknown) =>
    validateInput({ ...g, overrides } as CalculatorInput, fixtureDataset).filter((e) => e.field === 'overrides').map((e) => e.code);

  test('omitted or empty overrides are fine', () => {
    expect(codes(undefined)).toEqual([]);
    expect(codes([])).toEqual([]);
  });
  test('in-range values for ingredients of the chosen base are fine', () => {
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99.7 }, { ingredientId: 'panax_ginseng', extractRatio: 4 }])).toEqual([]);
  });
  test('bounds are inclusive and checked', () => {
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 90 }])).toEqual([]);
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 100 }])).toEqual([]);
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 89.99 }])).toEqual(['out_of_range']);
    expect(codes([{ ingredientId: 'panax_ginseng', extractRatio: 20.01 }])).toEqual(['out_of_range']);
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: Number.NaN }])).toEqual(['out_of_range']);
  });
  test('ingredients outside the chosen base, unknown ids and ingredients without bounds are not overridable', () => {
    expect(codes([{ ingredientId: 'guarana', caffeinePercent: 10 }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'nope', caffeinePercent: 10 }])).toEqual(['not_overridable']);
    expect(
      validateInput({ ...valid, baseId: 'easy', overrides: [{ ingredientId: 'matcha', caffeinePercent: 3 }] }, fixtureDataset)
        .map((e) => e.code),
    ).toEqual(['not_overridable']);
  });
  test('the wrong kind of value, none, or both is not overridable', () => {
    expect(codes([{ ingredientId: 'panax_ginseng', caffeinePercent: 3 }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'caffeine_anhydrous' }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99, extractRatio: 2 }])).toEqual(['not_overridable']);
  });
  test('the same ingredient twice is a duplicate; each code is reported once', () => {
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99 }, { ingredientId: 'caffeine_anhydrous', caffeinePercent: 98 }])).toEqual(['duplicate']);
    expect(codes([{ ingredientId: 'nope', caffeinePercent: 1 }, { ingredientId: 'nope2', caffeinePercent: 1 }])).toEqual(['not_overridable']);
  });
  test('a non-array overrides value fails closed', () => {
    expect(codes('caffeine')).toEqual(['not_overridable']);
    expect(codes([null])).toEqual(['not_overridable']);
  });
});
