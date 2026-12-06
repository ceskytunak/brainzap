import { describe, expect, test } from 'vitest';
import { calculate } from '../lib/calculator/calculate';
import { describeSafetyProperties } from '../lib/calculator/safetyProperties';
import type { CalculatorInput, Mode, Tolerance } from '../lib/calculator/types';
import { dataset } from './load';

// The seed has no modules and no multi-source base; the fixture run covers those paths.
// The same invariants, on the data the site actually publishes.
describeSafetyProperties('published dataset (src/data)', dataset);

/*
 * Owner decision (docs/research/bulk-density.md): the published densities must keep the default
 * base within 3 size 00 capsules per serving at every weight and mode, with the plain ginseng
 * powder (the bulkiest choice).
 */
describe('published dataset: capsule fit', () => {
  const base = dataset.bases[0]!;
  const modes: Mode[] = ['light', 'balanced', 'max'];
  const tolerances: Tolerance[] = ['low', 'normal'];
  const weights = Array.from({ length: 150 - 40 + 1 }, (_, i) => 40 + i);
  const confirmedDefaults = dataset.ingredients
    .filter((i) => i.formChoiceRequired === true)
    .map((i) => i.id);

  test.each(modes)('the default base fits in at most 3 size 00 capsules in %s mode, 40–150 kg', (mode) => {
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
        if (outcome.kind === 'ok') expect(outcome.result.capsulesPerServing).toBeLessThanOrEqual(3);
      }
    }
  });
});
