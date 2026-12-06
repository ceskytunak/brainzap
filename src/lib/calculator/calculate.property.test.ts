import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import { calculate } from './calculate';
import { describeSafetyProperties } from './safetyProperties';
import type { CalculatorInput } from './types';

describeSafetyProperties('fixture dataset', fixtureDataset);

/**
 * The plain fixture's ULs never bind (2000 / 400 and 12 / 1.4 both exceed the ceiling of 3),
 * so the UL properties would pass without the UL loop. Here they bind at 2 servings a day.
 */
const bindingUls = structuredClone(fixtureDataset);
bindingUls.bases.find((b) => b.id === 'with_ginseng')!.fixedActives![0]!.ulMgPerDay = 800; // 800 / 400 → 2
bindingUls.modules.find((m) => m.id === 'b_vitamins')!.ingredients[0]!.ulMgPerDay = 2.8; // 2.8 / 1.4 → 2
describeSafetyProperties('fixture with binding ULs', bindingUls);

/** Guarana in the `easy` base needs a form choice too (spec 12.5), so the property covers a caffeine source (review F4). */
const guaranaChoice = structuredClone(fixtureDataset);
guaranaChoice.ingredients.find((i) => i.id === 'guarana')!.formChoiceRequired = true;
describeSafetyProperties('fixture with a form choice for guarana', guaranaChoice);

test('the guarana variant has a base that contains guarana', () => {
  expect(guaranaChoice.bases.some((b) => b.caffeineShare.some((e) => e.ingredient === 'guarana'))).toBe(true);
});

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
    expect(calculate({ ...input, mode: 'max', moduleIds: ['bacopa'], capsuleSize: '0' }, fixtureDataset).kind).toBe('unfeasible');
  });
});

describe('the binding-UL variant really binds', () => {
  // 40 kg light = 40 mg caffeine: caffeine alone allows the ceiling of 3 servings, the ULs only 2.
  const light: CalculatorInput = { weightKg: 40, mode: 'light', tolerance: 'normal', screening: [], baseId: 'easy', moduleIds: [], capsuleSize: '00', batchServings: 60 };
  const servings = (input: CalculatorInput) => {
    const outcome = calculate(input, bindingUls);
    return outcome.kind === 'ok' ? outcome.result.maxServingsPerDay : outcome.kind;
  };
  test.each([
    ['no UL', light, 3],
    ['vitamin B6 UL', { ...light, moduleIds: ['b_vitamins'] }, 2],
    ['ginseng UL', { ...light, baseId: 'with_ginseng', confirmedDefaults: ['panax_ginseng'] }, 2],
  ])('%s', (_, input, expected) => expect(servings(input)).toBe(expected));
});
