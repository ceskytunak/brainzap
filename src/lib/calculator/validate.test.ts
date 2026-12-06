import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import { calculate } from './calculate';
import type { CalculatorInput } from './types';
import { ownOverrides, validateInput } from './validate';

const valid: CalculatorInput = {
  weightKg: 80,
  mode: 'balanced',
  tolerance: 'normal',
  screening: [],
  baseId: 'strong',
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
  test('modules are not offered in v3: any module id is rejected (spec 14.5)', () => {
    expect(errorsFor({ moduleIds: ['theanine'] })).toEqual([{ field: 'moduleIds', code: 'unknown_id' }]);
    expect(errorsFor({ moduleIds: ['bacopa', 'bacopa'] })).toEqual([{ field: 'moduleIds', code: 'unknown_id' }]);
    expect(errorsFor({ moduleIds: 'bacopa' })).toEqual([{ field: 'moduleIds', code: 'unknown_id' }]);
  });
});

describe('validateInput: overrides (spec 12.2)', () => {
  const g = { ...valid, baseId: 'easy' };
  // Ginseng needs a form choice (spec 12.5): a ginseng override, or else the confirmed default powder.
  const choiceFor = (overrides: unknown) =>
    Array.isArray(overrides) && overrides.some((o) => o?.ingredientId === 'panax_ginseng') ? [] : ['panax_ginseng'];
  const codes = (overrides: unknown) =>
    validateInput({ ...g, overrides, confirmedDefaults: choiceFor(overrides) } as CalculatorInput, fixtureDataset)
      .filter((e) => e.field === 'overrides')
      .map((e) => e.code);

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
    expect(codes([{ ingredientId: 'bacopa', caffeinePercent: 10 }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'nope', caffeinePercent: 10 }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'vitamin_b6', caffeinePercent: 3 }])).toEqual(['not_overridable']);
    expect(
      validateInput({ ...valid, overrides: [{ ingredientId: 'guarana', caffeinePercent: 10 }] }, fixtureDataset).map((e) => e.code),
    ).toEqual(['not_overridable']);
  });
  test('the wrong kind of value, none, or both is not overridable', () => {
    expect(codes([{ ingredientId: 'panax_ginseng', caffeinePercent: 3 }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'caffeine_anhydrous' }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99, extractRatio: 2 }])).toEqual(['not_overridable']);
  });
  test('the same ingredient twice is a duplicate; each code is reported once per ingredient', () => {
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99 }, { ingredientId: 'caffeine_anhydrous', caffeinePercent: 98 }])).toEqual(['duplicate']);
    expect(codes([{ ingredientId: 'nope', caffeinePercent: 1 }, { ingredientId: 'nope', caffeinePercent: 2 }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'nope', caffeinePercent: 1 }, { ingredientId: 'nope2', caffeinePercent: 1 }])).toEqual(['not_overridable', 'not_overridable']);
  });
  test('a non-array overrides value fails closed', () => {
    expect(codes('caffeine')).toEqual(['not_overridable']);
    expect(codes([null])).toEqual(['not_overridable']);
  });
});

describe('validateInput: form choice (spec 12.5)', () => {
  const g: CalculatorInput = { ...valid, baseId: 'easy' };
  const errs = (patch: Record<string, unknown>) => validateInput({ ...g, ...patch } as CalculatorInput, fixtureDataset);

  test('a formChoiceRequired ingredient without a choice is form_choice_missing', () => {
    expect(errs({})).toEqual([{ field: 'overrides', code: 'form_choice_missing', ingredientId: 'panax_ginseng' }]);
    expect(errs({ confirmedDefaults: [] })).toEqual([{ field: 'overrides', code: 'form_choice_missing', ingredientId: 'panax_ginseng' }]);
    // A caffeine override is not a choice for ginseng.
    expect(errs({ overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99 }] })).toEqual([
      { field: 'overrides', code: 'form_choice_missing', ingredientId: 'panax_ginseng' },
    ]);
  });
  test('the confirmed default or an override is a choice', () => {
    expect(errs({ confirmedDefaults: ['panax_ginseng'] })).toEqual([]);
    expect(errs({ overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] })).toEqual([]);
  });
  test('both the confirmed default and an override is conflicting_choice (review F3)', () => {
    expect(errs({ confirmedDefaults: ['panax_ginseng'], overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] })).toEqual([
      { field: 'overrides', code: 'conflicting_choice', ingredientId: 'panax_ginseng' },
    ]);
  });
  test('a confirmed default that is not a formChoiceRequired ingredient of the base is not_overridable', () => {
    expect(errs({ confirmedDefaults: ['panax_ginseng', 'caffeine_anhydrous'] })).toEqual([
      { field: 'confirmedDefaults', code: 'not_overridable', ingredientId: 'caffeine_anhydrous' },
    ]);
    expect(errs({ confirmedDefaults: ['panax_ginseng', 'nope'] })).toEqual([
      { field: 'confirmedDefaults', code: 'not_overridable', ingredientId: 'nope' },
    ]);
    expect(validateInput({ ...valid, confirmedDefaults: ['panax_ginseng'] }, fixtureDataset)).toEqual([
      { field: 'confirmedDefaults', code: 'not_overridable', ingredientId: 'panax_ginseng' },
    ]);
  });
  test('confirmedDefaults that is not an array of strings is not_overridable', () => {
    expect(errs({ confirmedDefaults: 'panax_ginseng' })).toContainEqual({ field: 'confirmedDefaults', code: 'not_overridable' });
    expect(errs({ confirmedDefaults: ['panax_ginseng', 42] })).toStrictEqual([{ field: 'confirmedDefaults', code: 'not_overridable' }]);
  });
  test('a repeated confirmed default is a duplicate', () => {
    expect(errs({ confirmedDefaults: ['panax_ginseng', 'panax_ginseng'] })).toEqual([
      { field: 'confirmedDefaults', code: 'duplicate', ingredientId: 'panax_ginseng' },
    ]);
  });
});

describe('validateInput: override errors name the ingredient (review I2)', () => {
  const g = { ...valid, baseId: 'easy', confirmedDefaults: ['panax_ginseng'] };
  const errs = (overrides: unknown) => validateInput({ ...g, overrides } as CalculatorInput, fixtureDataset);

  test('errors on an entry with a string id carry it', () => {
    expect(errs([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 120 }])).toStrictEqual([
      { field: 'overrides', code: 'out_of_range', ingredientId: 'caffeine_anhydrous' },
    ]);
    expect(errs([{ ingredientId: 'bacopa', caffeinePercent: 10 }])).toStrictEqual([
      { field: 'overrides', code: 'not_overridable', ingredientId: 'bacopa' },
    ]);
    expect(errs([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99 }, { ingredientId: 'caffeine_anhydrous', caffeinePercent: 98 }])).toStrictEqual([
      { field: 'overrides', code: 'duplicate', ingredientId: 'caffeine_anhydrous' },
    ]);
  });
  test('errors without a string id carry none', () => {
    expect(errs('caffeine')).toStrictEqual([{ field: 'overrides', code: 'not_overridable' }]);
    expect(errs([null])).toStrictEqual([{ field: 'overrides', code: 'not_overridable' }]);
    expect(errs([{ ingredientId: 7, caffeinePercent: 99 }])).toStrictEqual([{ field: 'overrides', code: 'not_overridable' }]);
  });
  test('two ingredients with the same code get one error each', () => {
    const overrides = [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 120 }, { ingredientId: 'panax_ginseng', extractRatio: 8 }];
    expect(validateInput({ ...valid, baseId: 'easy', overrides }, fixtureDataset)).toEqual([
      { field: 'overrides', code: 'out_of_range', ingredientId: 'caffeine_anhydrous' },
      { field: 'overrides', code: 'out_of_range', ingredientId: 'panax_ginseng' },
    ]);
  });
});

describe('ownOverrides (review M1)', () => {
  test('undefined is an empty list; a non-array is null', () => {
    expect(ownOverrides(undefined)).toEqual([]);
    expect(ownOverrides('x')).toBeNull();
    expect(ownOverrides(null)).toBeNull();
    expect(ownOverrides({ length: 1, 0: {} })).toBeNull();
  });
  test('copies keep only own ingredientId, caffeinePercent and extractRatio', () => {
    const inherited = Object.assign(Object.create({ caffeinePercent: 99, extractRatio: 4 }), { ingredientId: 'caffeine_anhydrous' });
    const list = [{ ingredientId: 'guarana', caffeinePercent: 10, extra: 1 }, inherited, null];
    const copies = ownOverrides(list)!;
    expect(copies).toStrictEqual([{ ingredientId: 'guarana', caffeinePercent: 10 }, { ingredientId: 'caffeine_anhydrous' }, {}]);
    expect(copies[0]).not.toBe(list[0]);
  });
  test('each value is read once', () => {
    let reads = 0;
    const entry = { ingredientId: 'caffeine_anhydrous', get caffeinePercent() { reads += 1; return 99; } };
    ownOverrides([entry]);
    expect(reads).toBe(1);
  });
  test('a polluted Object.prototype does not supply a missing label value', () => {
    const proto = Object.prototype as Record<string, unknown>;
    proto.caffeinePercent = 99;
    try {
      expect(validateInput({ ...valid, overrides: [{ ingredientId: 'caffeine_anhydrous' }] }, fixtureDataset)).toEqual([
        { field: 'overrides', code: 'not_overridable', ingredientId: 'caffeine_anhydrous' },
      ]);
    } finally {
      delete proto.caffeinePercent;
    }
  });
});

describe('validateInput: extract without a stated ratio or content (spec 12.6)', () => {
  const g: CalculatorInput = { ...valid, baseId: 'easy' };
  const errs = (patch: Record<string, unknown>) => validateInput({ ...g, ...patch } as CalculatorInput, fixtureDataset);

  test('a formChoiceRequired ingredient listed as an unknown extract is refused with unknown_extract', () => {
    expect(errs({ unknownExtracts: ['panax_ginseng'] })).toStrictEqual([
      { field: 'overrides', code: 'unknown_extract', ingredientId: 'panax_ginseng' },
    ]);
  });
  test('an unknown extract counts as the form choice: no form_choice_missing besides it', () => {
    expect(errs({ unknownExtracts: ['panax_ginseng'] }).map((e) => e.code)).not.toContain('form_choice_missing');
  });
  test('together with the confirmed default or a label value it is also conflicting_choice', () => {
    expect(errs({ unknownExtracts: ['panax_ginseng'], confirmedDefaults: ['panax_ginseng'] })).toEqual([
      { field: 'overrides', code: 'unknown_extract', ingredientId: 'panax_ginseng' },
      { field: 'overrides', code: 'conflicting_choice', ingredientId: 'panax_ginseng' },
    ]);
    expect(errs({ unknownExtracts: ['panax_ginseng'], overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] })).toEqual([
      { field: 'overrides', code: 'unknown_extract', ingredientId: 'panax_ginseng' },
      { field: 'overrides', code: 'conflicting_choice', ingredientId: 'panax_ginseng' },
    ]);
  });
  test('any other id is not_overridable', () => {
    const notOverridable = (id: string) => ({ field: 'unknownExtracts', code: 'not_overridable', ingredientId: id });
    // Overridable, but no form choice.
    expect(errs({ confirmedDefaults: ['panax_ginseng'], unknownExtracts: ['caffeine_anhydrous'] })).toStrictEqual([notOverridable('caffeine_anhydrous')]);
    // Unknown id; not in the chosen base.
    expect(errs({ confirmedDefaults: ['panax_ginseng'], unknownExtracts: ['nope'] })).toStrictEqual([notOverridable('nope')]);
    expect(validateInput({ ...valid, unknownExtracts: ['panax_ginseng'] }, fixtureDataset)).toStrictEqual([notOverridable('panax_ginseng')]);
  });
  test('a non-array or non-string entry fails closed; a repeated id is a duplicate', () => {
    expect(errs({ unknownExtracts: 'panax_ginseng' })).toContainEqual({ field: 'unknownExtracts', code: 'not_overridable' });
    expect(errs({ confirmedDefaults: ['panax_ginseng'], unknownExtracts: [42] })).toStrictEqual([{ field: 'unknownExtracts', code: 'not_overridable' }]);
    expect(errs({ unknownExtracts: ['panax_ginseng', 'panax_ginseng'] })).toContainEqual({
      field: 'unknownExtracts',
      code: 'duplicate',
      ingredientId: 'panax_ginseng',
    });
  });
  test('a caffeine source with a form choice is refused the same way', () => {
    const data = structuredClone(fixtureDataset);
    data.ingredients.find((i) => i.id === 'guarana')!.formChoiceRequired = true;
    expect(validateInput({ ...valid, baseId: 'easy', confirmedDefaults: ['panax_ginseng'], unknownExtracts: ['guarana'] }, data)).toStrictEqual([
      { field: 'overrides', code: 'unknown_extract', ingredientId: 'guarana' },
    ]);
  });
  test('the list is read once, from a snapshot', () => {
    let reads = 0;
    const input = {
      ...g,
      confirmedDefaults: ['panax_ginseng'],
      get unknownExtracts() {
        reads += 1;
        return reads === 1 ? ['panax_ginseng'] : [];
      },
    };
    expect(validateInput(input as CalculatorInput, fixtureDataset).map((e) => e.code)).toContain('unknown_extract');
    expect(reads).toBe(1);
  });
});

describe('validateInput: id fields must be strings (review M2)', () => {
  /** Coerces to `first` on its first string conversion and to `then` on every later one. */
  const flipping = (first: string, then: string) => {
    let reads = 0;
    return { toString: () => (reads++ === 0 ? first : then) };
  };

  test.each([
    ['mode', 'balanced', 'max'],
    ['tolerance', 'low', 'normal'],
    ['baseId', 'strong', 'easy'],
    ['capsuleSize', '000', '00'],
  ])('a %s that coerces to a valid id is rejected before any lookup', (field, first, then) => {
    expect(validateInput({ ...valid, [field]: flipping(first, then) } as unknown as CalculatorInput, fixtureDataset)).toEqual([
      { field, code: 'unknown_id' },
    ]);
    expect(calculate({ ...valid, [field]: flipping(first, then) } as unknown as CalculatorInput, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field, code: 'unknown_id' }],
    });
  });
});
