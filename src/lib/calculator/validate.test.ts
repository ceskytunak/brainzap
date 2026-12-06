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
