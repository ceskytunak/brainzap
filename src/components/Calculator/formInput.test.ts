import { describe, expect, test } from 'vitest';
import { calculate } from '../../lib/calculator';
import { fixtureDataset } from '../../lib/calculator/__fixtures__/dataset';
import { toCalculatorInput, type FormFields } from './formInput';

const fields: FormFields = {
  screening: [],
  weightKg: '80',
  mode: 'balanced',
  tolerance: 'normal',
  baseId: 'easy',
  moduleIds: [],
  capsuleSize: '00',
  batchServings: '60',
  labelValues: {},
  formChoices: {},
};

const kind = (patch: Partial<FormFields>) => calculate(toCalculatorInput({ ...fields, ...patch }, fixtureDataset), fixtureDataset).kind;

describe('toCalculatorInput', () => {
  test('a complete form computes', () => expect(kind({})).toBe('ok'));

  test.each(['', ' ', '8', '80,', '80kg', '1e2', '80,5,3', '100abc', ',5'])('weight "%s" while typing is invalid', (weightKg) => {
    expect(kind({ weightKg })).toBe('invalid');
  });

  test.each(['', '6', '6.5', 'abc'])('batch "%s" is invalid', (batchServings) => {
    expect(kind({ batchServings })).toBe('invalid');
  });

  test('a half-typed label value is invalid, not ignored', () => {
    expect(kind({ labelValues: { caffeine_anhydrous: '9' } })).toBe('invalid');
    expect(kind({ labelValues: { caffeine_anhydrous: '99,' } })).toBe('invalid');
    expect(kind({ labelValues: { caffeine_anhydrous: '99,7' } })).toBe('ok');
  });

  test('a required form choice must be made', () => {
    expect(kind({ baseId: 'with_ginseng' })).toBe('invalid');
    expect(kind({ baseId: 'with_ginseng', formChoices: { panax_ginseng: 'powder' } })).toBe('ok');
    expect(kind({ baseId: 'with_ginseng', formChoices: { panax_ginseng: 'unknown' } })).toBe('invalid');
    expect(kind({ baseId: 'with_ginseng', formChoices: { panax_ginseng: 'extract' } })).toBe('invalid');
    expect(kind({ baseId: 'with_ginseng', formChoices: { panax_ginseng: 'extract' }, labelValues: { panax_ginseng: '4' } })).toBe('ok');
  });

  test('a ratio typed for the extract is dropped for the powder', () => {
    const input = toCalculatorInput(
      { ...fields, baseId: 'with_ginseng', formChoices: { panax_ginseng: 'powder' }, labelValues: { panax_ginseng: '4' } },
      fixtureDataset,
    );
    expect(input.overrides).toEqual([]);
    expect(input.confirmedDefaults).toEqual(['panax_ginseng']);
  });

  test('a screening flag blocks', () => expect(kind({ screening: ['under_18'] })).toBe('blocked'));
});
