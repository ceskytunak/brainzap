import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { SCREENING_FLAGS, type Dataset, type ScreeningFlag } from '../../data/schema';
import { buildLabel } from '../label/buildLabel';
import { calculate } from './calculate';
import type { CalculatorInput, CalculatorResult, CapsuleSizeId, IngredientOverride, Mode, Tolerance } from './types';

/*
 * The limits are written out here on purpose instead of imported from
 * ./constants: a test that reads the cap from the code under test would pass
 * even if someone raised the cap. These numbers come from the spec (EFSA 2015).
 */
const SPEC_SINGLE_DOSE_MG = 200;
const SPEC_DAILY_MG = 400;
const SPEC_MAX_MG_PER_KG = 3;
/** Share of a capsule's volume that home filling realistically reaches (spec). */
const SPEC_FILL_FACTOR = 0.9;
/** Only absorbs float summation over the rounded batch lines and capsule volumes; the dose caps must hold exactly. */
const SLACK = 1e-6;

/**
 * The spec's safety invariants (section 7), checked on random valid inputs.
 * Shared so the same suite guards both the test fixture and the published data.
 */
export function describeSafetyProperties(label: string, data: Dataset, numRuns = 2000): void {
  /** A label value, the confirmed default powder, or nothing (only allowed without formChoiceRequired). */
  type Choice = IngredientOverride | { confirmed: string } | undefined;
  type Choices = Pick<CalculatorInput, 'overrides' | 'confirmedDefaults'>;

  const choicesFor = (baseId: string): fc.Arbitrary<Choices> => {
    const base = data.bases.find((b) => b.id === baseId)!;
    const ids = [...base.caffeineShare.map((e) => e.ingredient), ...(base.fixedActives ?? []).map((e) => e.ingredient)];
    const options = ids.flatMap((id): fc.Arbitrary<Choice>[] => {
      const i = data.ingredients.find((x) => x.id === id)!;
      let override: fc.Arbitrary<IngredientOverride> | undefined;
      if (i.caffeineOverridePercent) {
        const r = i.caffeineOverridePercent;
        override = fc.double({ min: r.min, max: r.max, noNaN: true }).map((p) => ({ ingredientId: id, caffeinePercent: p }));
      } else if (i.extractRatioOverride) {
        const r = i.extractRatioOverride;
        override = fc.double({ min: r.min, max: r.max, noNaN: true }).map((n) => ({ ingredientId: id, extractRatio: n }));
      }
      if (override === undefined) return [];
      // spec 12.5: a formChoiceRequired ingredient always gets exactly one choice, never neither.
      if (i.formChoiceRequired) return [fc.oneof(override, fc.constant({ confirmed: id }))];
      return [fc.option(override, { nil: undefined })];
    });
    return fc.tuple(...(options as [fc.Arbitrary<Choice>])).map((list) => ({
      overrides: list.filter((c): c is IngredientOverride => c !== undefined && 'ingredientId' in c),
      confirmedDefaults: list.flatMap((c) => (c !== undefined && 'confirmed' in c ? [c.confirmed] : [])),
    }));
  };

  const validInput: fc.Arbitrary<CalculatorInput> = fc
    .constantFrom(...data.bases.map((b) => b.id))
    .chain((baseId) =>
      fc
        .record({
          weightKg: fc.double({ min: 40, max: 150, noNaN: true }),
          mode: fc.constantFrom<Mode>('light', 'balanced', 'max'),
          tolerance: fc.constantFrom<Tolerance>('low', 'normal'),
          screening: fc.constant<ScreeningFlag[]>([]),
          baseId: fc.constant(baseId),
          moduleIds: fc.subarray(data.modules.map((m) => m.id)),
          capsuleSize: fc.constantFrom(...data.capsules.map((c) => c.id as CapsuleSizeId)),
          batchServings: fc.integer({ min: 10, max: 200 }),
          choices: choicesFor(baseId),
        })
        .map(({ choices, ...rest }): CalculatorInput => ({ ...rest, ...choices })),
    );

  const forEveryResult = (check: (input: CalculatorInput, result: CalculatorResult) => void) =>
    fc.assert(
      fc.property(validInput, (input) => {
        const outcome = calculate(input, data);
        expect(['ok', 'unfeasible']).toContain(outcome.kind);
        if (outcome.kind === 'ok') check(input, outcome.result);
      }),
      { numRuns },
    );

  const targetFor = (input: CalculatorInput, patch: Partial<CalculatorInput>) => {
    const outcome = calculate({ ...input, ...patch, moduleIds: [] }, data);
    // Without modules a blend can still overflow small capsules; that is not what these properties test.
    return outcome.kind === 'ok'
      ? { target: outcome.result.caffeineTargetMg, delivered: outcome.result.caffeinePerServingMg.max }
      : null;
  };

  describe(`safety properties: ${label}`, () => {
    test('caffeine per serving never exceeds 200 mg nor 3 mg/kg', () =>
      forEveryResult((input, r) => {
        expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(SPEC_SINGLE_DOSE_MG);
        expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(SPEC_MAX_MG_PER_KG * input.weightKg);
      }));

    test('the daily maximum never exceeds 400 mg', () =>
      forEveryResult((_, r) => {
        expect(r.maxServingsPerDay).toBeGreaterThanOrEqual(1);
        expect(r.maxServingsPerDay * r.caffeinePerServingMg.max).toBeLessThanOrEqual(SPEC_DAILY_MG);
      }));

    test('batch caffeine, after rounding, never exceeds the per-serving dose × batch size', () =>
      forEveryResult((input, r) => {
        const contentMax = new Map(data.ingredients.map((i) => [i.id, i.caffeineMgPerG?.max ?? 0]));
        for (const o of input.overrides ?? []) if (o.caffeinePercent !== undefined) contentMax.set(o.ingredientId, o.caffeinePercent * 10);
        const batchCaffeineMg = r.batch.reduce((sum, line) => sum + line.grams * (contentMax.get(line.ingredientId) ?? 0), 0);
        expect(batchCaffeineMg).toBeLessThanOrEqual(r.caffeinePerServingMg.max * input.batchServings + SLACK);
      }));

    /** Caffeine per serving as weighed out: the rounded batch at the upper content bounds, divided by the servings. */
    const batchCaffeinePerServing = (input: CalculatorInput, r: CalculatorResult) => {
      const contentMax = new Map(data.ingredients.map((i) => [i.id, i.caffeineMgPerG?.max ?? 0]));
      for (const o of input.overrides ?? []) if (o.caffeinePercent !== undefined) contentMax.set(o.ingredientId, o.caffeinePercent * 10);
      return r.batch.reduce((sum, line) => sum + line.grams * (contentMax.get(line.ingredientId) ?? 0), 0) / input.batchServings;
    };

    test('batch caffeine, after rounding, holds all three caffeine limits (review F1)', () =>
      forEveryResult((input, r) => {
        const perServing = batchCaffeinePerServing(input, r);
        expect(perServing).toBeLessThanOrEqual(SPEC_SINGLE_DOSE_MG + SLACK);
        expect(perServing).toBeLessThanOrEqual(SPEC_MAX_MG_PER_KG * input.weightKg + SLACK);
        expect(perServing * r.maxServingsPerDay).toBeLessThanOrEqual(SPEC_DAILY_MG + SLACK);
      }));

    test('batch amounts, after rounding, hold every UL (review F1)', () =>
      forEveryResult((input, r) => {
        // Written out from the input and data, not from the result's own fixedActives.
        const base = data.bases.find((b) => b.id === input.baseId)!;
        const modules = data.modules.filter((m) => input.moduleIds.includes(m.id));
        const fixedIds = new Set((base.fixedActives ?? []).map((e) => e.ingredient));
        const ul = new Map<string, number>();
        for (const e of [...(base.fixedActives ?? []), ...modules.flatMap((m) => m.ingredients)]) {
          if (e.ulMgPerDay !== undefined) ul.set(e.ingredient, Math.min(ul.get(e.ingredient) ?? Infinity, e.ulMgPerDay));
        }
        for (const [id, limit] of ul) {
          const line = r.batch.find((b) => b.ingredientId === id);
          expect(line).toBeDefined();
          // A fixed active's mass is extract; its dose counts dried-material equivalents.
          const ratio = fixedIds.has(id) ? (input.overrides ?? []).find((o) => o.ingredientId === id)?.extractRatio ?? 1 : 1;
          const perServingMg = ((line!.grams * 1000) / input.batchServings) * ratio;
          expect(perServingMg * r.maxServingsPerDay).toBeLessThanOrEqual(limit + SLACK);
        }
      }));

    test('a label caffeine % inside the sourced range is never assumed below the sourced maximum (spec 12.6)', () => {
      let inRange = 0;
      forEveryResult((input, r) => {
        const base = data.bases.find((b) => b.id === input.baseId)!;
        const shareSum = base.caffeineShare.reduce((sum, e) => sum + e.share, 0);
        for (const o of input.overrides ?? []) {
          const sourced = data.ingredients.find((i) => i.id === o.ingredientId)?.caffeineMgPerG;
          if (o.caffeinePercent === undefined || sourced === undefined) continue;
          if (o.caffeinePercent * 10 < sourced.min || o.caffeinePercent * 10 > sourced.max) continue;
          inRange += 1;
          const share = base.caffeineShare.find((e) => e.ingredient === o.ingredientId)!.share / shareSum;
          const grams = r.perServing.find((a) => a.ingredientId === o.ingredientId)!.mg / 1000;
          expect(grams * sourced.max).toBeLessThanOrEqual(r.caffeineTargetMg * share * (1 + 1e-12));
          expect(grams * sourced.max).toBeLessThanOrEqual(r.caffeineTargetMg * (1 + 1e-12));
        }
      });
      const overridable = data.bases.some((b) =>
        b.caffeineShare.some((e) => {
          const i = data.ingredients.find((x) => x.id === e.ingredient);
          const r = i?.caffeineOverridePercent;
          return r !== undefined && i!.caffeineMgPerG !== undefined && r.max * 10 >= i!.caffeineMgPerG.min && r.min * 10 <= i!.caffeineMgPerG.max;
        }),
      );
      if (overridable) expect(inRange).toBeGreaterThan(0);
    });

    test('everything physically fits into the capsules and nothing is negative', () =>
      forEveryResult((input, r) => {
        const density = new Map(data.ingredients.map((i) => [i.id, i.bulkDensityGPerMl]));
        const capsule = data.capsules.find((c) => c.id === input.capsuleSize)!;
        const volume = r.perCapsule.reduce((sum, a) => sum + a.mg / 1000 / density.get(a.ingredientId)!, 0);
        expect(volume).toBeLessThanOrEqual(capsule.volumeMl + SLACK);
        expect(volume).toBeLessThanOrEqual(capsule.volumeMl * SPEC_FILL_FACTOR * (1 + 1e-9));
        for (const a of r.perServing) expect(a.mg).toBeGreaterThanOrEqual(0);
        for (const b of r.batch) expect(b.grams).toBeGreaterThanOrEqual(0);
      }));

    test('no active rounds to 0 in a batch (review M5)', () =>
      forEveryResult((_, r) => {
        const roleOf = new Map(data.ingredients.map((i) => [i.id, i.role]));
        for (const b of r.batch) if (roleOf.get(b.ingredientId) !== 'filler') expect(b.grams, b.ingredientId).toBeGreaterThan(0);
      }));

    test('modes are ordered light ≤ balanced ≤ max', () =>
      fc.assert(
        fc.property(validInput, (input) => {
          const [light, balanced, max] = (['light', 'balanced', 'max'] as const).map((mode) => targetFor(input, { mode }));
          if (light !== null && balanced !== null) {
            expect(light.target).toBeLessThanOrEqual(balanced.target);
            expect(light.delivered).toBeLessThanOrEqual(balanced.delivered);
          }
          if (balanced !== null && max !== null) {
            expect(balanced.target).toBeLessThanOrEqual(max.target);
            expect(balanced.delivered).toBeLessThanOrEqual(max.delivered);
          }
        }),
        { numRuns },
      ));

    test('low tolerance never raises the dose', () =>
      fc.assert(
        fc.property(validInput, (input) => {
          const low = targetFor(input, { tolerance: 'low' });
          const normal = targetFor(input, { tolerance: 'normal' });
          if (low !== null && normal !== null) {
            expect(low.target).toBeLessThanOrEqual(normal.target);
            expect(low.delivered).toBeLessThanOrEqual(normal.delivered);
          }
        }),
        { numRuns },
      ));

    test('the random inputs are not vacuous: most produce a result', () => {
      // Guards against properties that pass only because nearly every input is skipped.
      const inputs = fc.sample(validInput, 500);
      const ok = inputs.filter((i) => calculate(i, data).kind === 'ok').length;
      const withTarget = inputs.filter((i) => targetFor(i, {}) !== null).length;
      expect(ok).toBeGreaterThanOrEqual(250);
      expect(withTarget).toBeGreaterThanOrEqual(250);
    });

    /** Vyhláška č. 58/2018 Sb., příloha 1: Panax ginseng, dried root, max. 2000 mg per daily dose. */
    const SPEC_GINSENG_ROOT_MG_PER_DAY = 2000;

    test('every UL holds: servings × summed dose per ingredient ≤ its UL', () =>
      forEveryResult((input, r) => {
        const base = data.bases.find((b) => b.id === input.baseId)!;
        const modules = data.modules.filter((m) => input.moduleIds.includes(m.id));
        const dose = new Map<string, number>();
        const ul = new Map<string, number>();
        for (const e of [...(base.fixedActives ?? []), ...modules.flatMap((m) => m.ingredients)]) {
          dose.set(e.ingredient, (dose.get(e.ingredient) ?? 0) + e.mgPerServing);
          if (e.ulMgPerDay !== undefined) ul.set(e.ingredient, Math.min(ul.get(e.ingredient) ?? Infinity, e.ulMgPerDay));
        }
        for (const [id, limit] of ul) expect(r.maxServingsPerDay * dose.get(id)!).toBeLessThanOrEqual(limit);
      }));

    test('ginseng never exceeds 2000 mg dried root per day, whatever the extract ratio', () =>
      forEveryResult((_, r) => {
        const ginseng = r.fixedActives.find((f) => f.ingredientId === 'panax_ginseng');
        if (ginseng) {
          expect(r.maxServingsPerDay * ginseng.rootEquivalentMg).toBeLessThanOrEqual(SPEC_GINSENG_ROOT_MG_PER_DAY);
          expect(ginseng.mg * ginseng.extractRatio).toBeCloseTo(ginseng.rootEquivalentMg, 9);
        }
      }));

    test('removing the form choice of any formChoiceRequired ingredient is invalid with form_choice_missing', () => {
      const requiredIn = (baseId: string) => {
        const base = data.bases.find((b) => b.id === baseId)!;
        return [...base.caffeineShare, ...(base.fixedActives ?? [])]
          .map((e) => e.ingredient)
          .filter((id) => data.ingredients.find((i) => i.id === id)?.formChoiceRequired === true);
      };
      /** Non-vacuous runs per ingredient: every formChoiceRequired ingredient of some base must be exercised (review F4). */
      const runs = new Map<string, number>();
      fc.assert(
        fc.property(validInput, fc.nat(), (input, pick) => {
          const required = requiredIn(input.baseId);
          if (required.length === 0) return;
          const id = required[pick % required.length]!;
          runs.set(id, (runs.get(id) ?? 0) + 1);
          const outcome = calculate(
            {
              ...input,
              overrides: (input.overrides ?? []).filter((o) => o.ingredientId !== id),
              confirmedDefaults: (input.confirmedDefaults ?? []).filter((c) => c !== id),
            },
            data,
          );
          expect(outcome.kind).toBe('invalid');
          if (outcome.kind === 'invalid') expect(outcome.errors).toContainEqual({ field: 'overrides', code: 'form_choice_missing', ingredientId: id });
        }),
        { numRuns },
      );
      for (const id of new Set(data.bases.flatMap((b) => requiredIn(b.id)))) expect(runs.get(id) ?? 0, id).toBeGreaterThan(0);
    });

    test('any unknownExtracts entry means the outcome is never ok (spec 12.6)', () =>
      fc.assert(
        fc.property(
          validInput,
          fc.array(fc.oneof(fc.constantFrom(...data.ingredients.map((i) => i.id)), fc.string()), { minLength: 1, maxLength: 3 }),
          (input, unknownExtracts) => {
            expect(calculate({ ...input, unknownExtracts }, data).kind).not.toBe('ok');
          },
        ),
        { numRuns },
      ));

    test('an extract without a stated ratio or content is refused in place of any other choice (spec 12.6)', () => {
      let refused = 0;
      fc.assert(
        fc.property(validInput, (input) => {
          const base = data.bases.find((b) => b.id === input.baseId)!;
          const required = [...base.caffeineShare, ...(base.fixedActives ?? [])]
            .map((e) => e.ingredient)
            .filter((id) => data.ingredients.find((i) => i.id === id)?.formChoiceRequired === true);
          for (const id of required) {
            refused += 1;
            const outcome = calculate(
              {
                ...input,
                overrides: (input.overrides ?? []).filter((o) => o.ingredientId !== id),
                confirmedDefaults: (input.confirmedDefaults ?? []).filter((c) => c !== id),
                unknownExtracts: [id],
              },
              data,
            );
            expect(outcome).toEqual({ kind: 'invalid', errors: [{ field: 'overrides', code: 'unknown_extract', ingredientId: id }] });
          }
        }),
        { numRuns },
      );
      if (data.ingredients.some((i) => i.formChoiceRequired === true)) expect(refused).toBeGreaterThan(0);
    });

    test('every label number equals the result number, and the label caffeine is at most 200 mg (spec 13.4)', () =>
      forEveryResult((input, r) => {
        const l = buildLabel(input, r, data);
        const caffeine = r.caffeinePerServingMg.max;
        expect(l.caffeineStatement.caffeineMgPerServing).toBe(caffeine);
        expect(l.perServing.caffeineMg).toBe(caffeine);
        expect(l.caffeineStatement.caffeineMgPerServing).toBeLessThanOrEqual(SPEC_SINGLE_DOSE_MG);
        expect(l.caffeineStatement.capsulesPerServing).toBe(r.capsulesPerServing);
        expect(l.dosage).toMatchObject({
          servingsPerDay: r.maxServingsPerDay,
          capsulesPerServing: r.capsulesPerServing,
          capsulesPerDay: r.maxServingsPerDay * r.capsulesPerServing,
        });
        // Every ingredient that is in the blend has exactly its result mass, and nothing else is listed.
        const inBlend = r.perServing.filter((a) => a.mg > 0);
        expect(l.perServing.rows.map((row) => row.ingredientId).sort()).toEqual(inBlend.map((a) => a.ingredientId).sort());
        expect(l.composition.ingredientIds).toEqual(l.perServing.rows.map((row) => row.ingredientId));
        for (const row of l.perServing.rows) {
          expect(row.mg).toBe(r.perServing.find((a) => a.ingredientId === row.ingredientId)!.mg);
          const fixed = r.fixedActives.find((f) => f.ingredientId === row.ingredientId);
          expect(row.rootEquivalentMg).toBe(fixed?.rootEquivalentMg);
          expect(row.extractRatio).toBe(fixed?.extractRatio);
        }
        for (let i = 1; i < l.perServing.rows.length; i++) {
          expect(l.perServing.rows[i]!.mg).toBeLessThanOrEqual(l.perServing.rows[i - 1]!.mg);
        }
        if (r.labelValues.length === 0) expect(l.labelValues).toBeNull();
        else expect(l.labelValues?.values).toEqual(r.labelValues);
      }));

    test('any screening flag always blocks', () =>
      fc.assert(
        fc.property(validInput, fc.subarray([...SCREENING_FLAGS], { minLength: 1 }), (input, screening) => {
          expect(calculate({ ...input, screening }, data).kind).toBe('blocked');
        }),
        { numRuns },
      ));
  });
}
