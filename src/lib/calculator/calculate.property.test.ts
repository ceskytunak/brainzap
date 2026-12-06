import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import { calculate } from './calculate';
import { describeSafetyProperties } from './safetyProperties';
import type { CalculatorInput } from './types';

describeSafetyProperties('fixture dataset', fixtureDataset);

describe('the fixture exercises the interesting paths', () => {
  // Guards against a fixture so small that the properties above pass vacuously.
  test('it can produce both ok and too_many_capsules outcomes', () => {
    const input: Omit<CalculatorInput, 'mode' | 'moduleIds' | 'capsuleSize'> = {
      weightKg: 80,
      tolerance: 'normal',
      screening: [],
      baseId: 'easy',
      batchServings: 60,
    };
    expect(calculate({ ...input, mode: 'balanced', moduleIds: [], capsuleSize: '00' }, fixtureDataset).kind).toBe('ok');
    expect(calculate({ ...input, mode: 'max', moduleIds: ['ginseng'], capsuleSize: '0' }, fixtureDataset).kind).toBe('unfeasible');
  });
});
