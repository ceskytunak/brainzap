import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import { calculate } from './calculate';
import { describeSafetyProperties } from './safetyProperties';
import type { CalculatorInput } from './types';

describeSafetyProperties('fixture dataset', fixtureDataset);

/**
 * The plain fixture's ULs never bind at the ceiling of 3 servings (spec 14.4), so the UL properties
 * would pass without the UL loop. Here they bind at 2 servings a day in max mode.
 */
const bindingUls = structuredClone(fixtureDataset);
const bindingRecipe = bindingUls.bases.find((b) => b.id === 'easy')!.recipe;
bindingRecipe.find((e) => e.ingredient === 'panax_ginseng')!.ulMgPerDay = 300; // 300 / 141.956 → 2
bindingRecipe.find((e) => e.ingredient === 'vitamin_b6')!.ulMgPerDay = 8; // 8 / 3.785 → 2
describeSafetyProperties('fixture with binding ULs', bindingUls);

/** Guarana in the `easy` base needs a form choice too (spec 12.5), so the property covers a caffeine source (review F4). */
const guaranaChoice = structuredClone(fixtureDataset);
guaranaChoice.ingredients.find((i) => i.id === 'guarana')!.formChoiceRequired = true;
describeSafetyProperties('fixture with a form choice for guarana', guaranaChoice);

test('the guarana variant has a base that contains guarana', () => {
  expect(guaranaChoice.bases.some((b) => b.recipe.some((e) => e.ingredient === 'guarana'))).toBe(true);
});

describe('the fixture exercises the interesting paths', () => {
  // Guards against a fixture so small that the properties above pass vacuously.
  const input: CalculatorInput = {
    weightKg: 80, mode: 'max', tolerance: 'normal', screening: [], baseId: 'easy', moduleIds: [], capsuleSize: '00', batchServings: 60,
    confirmedDefaults: ['panax_ginseng'],
  };
  const reasons = (patch: Partial<CalculatorInput>) => {
    const outcome = calculate({ ...input, ...patch }, fixtureDataset);
    return outcome.kind === 'ok' ? outcome.result.reductionReasons : outcome.kind;
  };
  test('it can produce a full result and reductions for either reason', () => {
    expect(reasons({})).toEqual([]);
    expect(reasons({ weightKg: 50, tolerance: 'low' })).toEqual(['caffeine_cap']);
    expect(reasons({ overrides: [{ ingredientId: 'matcha', caffeinePercent: 0.5 }] })).toEqual(['capsule_fill']);
  });
});

describe('the binding-UL variant really binds', () => {
  const max: CalculatorInput = {
    weightKg: 80, mode: 'max', tolerance: 'normal', screening: [], baseId: 'easy', moduleIds: [], capsuleSize: '00', batchServings: 60,
    confirmedDefaults: ['panax_ginseng'],
  };
  const servings = (input: CalculatorInput, data = bindingUls) => {
    const outcome = calculate(input, data);
    return outcome.kind === 'ok' ? outcome.result.maxServingsPerDay : outcome.kind;
  };
  test.each([
    ['no binding UL (plain fixture)', max, fixtureDataset, 3],
    ['ginseng and B6 ULs', max, bindingUls, 2],
  ])('%s', (_, input, data, expected) => expect(servings(input, data)).toBe(expected));
});
