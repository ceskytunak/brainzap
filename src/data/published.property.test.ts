import { describe, expect, test } from 'vitest';
import { calculate } from '../lib/calculator/calculate';
import { describeSafetyProperties } from '../lib/calculator/safetyProperties';
import type { CalculatorInput, Mode, Tolerance } from '../lib/calculator/types';
import { dataset } from './load';

// The same invariants, on the data the site actually publishes.
describeSafetyProperties('published dataset (src/data)', dataset);

/*
 * Spec 14: every weight, mode and tolerance of the default base fits exactly one size 00 capsule
 * with a non-negative filler. A mode too strong for the weight is reduced (spec 14.3), never refused.
 */
describe('published dataset: one capsule per serving', () => {
  const base = dataset.bases[0]!;
  const modes: Mode[] = ['light', 'balanced', 'max'];
  const tolerances: Tolerance[] = ['low', 'normal'];
  const weights = Array.from({ length: 150 - 40 + 1 }, (_, i) => 40 + i);
  const confirmedDefaults = dataset.ingredients
    .filter((i) => i.formChoiceRequired === true)
    .map((i) => i.id);

  test.each(modes)('the default base fills one size 00 capsule in %s mode, 40–150 kg', (mode) => {
    const fillMg = dataset.capsules.find((c) => c.id === '00')!.fillMg;
    for (const tolerance of tolerances) {
      for (const weightKg of weights) {
        const input: CalculatorInput = {
          weightKg,
          mode,
          tolerance,
          screening: [],
          baseId: base.id,
          moduleIds: [],
          capsuleSize: '00',
          batchServings: 30,
          confirmedDefaults,
        };
        const outcome = calculate(input, dataset);
        expect(outcome.kind, `${weightKg} kg, ${mode}, ${tolerance}`).toBe('ok');
        if (outcome.kind === 'ok') {
          // The default forms fill the capsule exactly at f = 1, so only the caffeine cap can reduce.
          expect(outcome.result.reductionReasons).not.toContain('capsule_fill');
          expect(outcome.result.capsulesPerServing).toBe(1);
          const total = outcome.result.perServing.reduce((sum, a) => sum + a.mg, 0);
          expect(total).toBeCloseTo(fillMg, 9);
          expect(outcome.result.perServing.every((a) => a.mg >= 0)).toBe(true);
        }
      }
    }
  });
});
