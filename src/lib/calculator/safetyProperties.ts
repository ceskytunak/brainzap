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
/** Spec 14.3: low tolerance allows 70 % of 3 mg/kg. */
const SPEC_TOLERANCE_FACTOR = { low: 0.7, normal: 1 } as const;
/** Spec 14.2: share of the capsule the active mix fills in each mode. */
const SPEC_ACTIVE_FRACTION = { max: 1, balanced: 0.8, light: 0.5 } as const;
/** Only absorbs float summation over the rounded batch lines; the dose caps must hold exactly. */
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
    const ids = base.recipe.map((e) => e.ingredient);
    const options = ids.flatMap((id): fc.Arbitrary<Choice>[] => {
      const i = data.ingredients.find((x) => x.id === id)!;
      let override: fc.Arbitrary<IngredientOverride> | undefined;
      if (i.caffeineOverridePercent) {
        const r = i.caffeineOverridePercent;
        const any = fc.double({ min: r.min, max: r.max, noNaN: true });
        // A label caffeine % below the sourced range needs more powder and often reduces the active
        // fraction to fit the capsule. Nine in ten values are within or above the sourced range; the
        // tenth draws from the whole allowed range and keeps the capsule_fill reduction covered.
        const atOrAboveSourced = Math.max(r.min, (i.caffeineMgPerG?.min ?? 0) / 10);
        const percent =
          atOrAboveSourced <= r.max
            ? fc.oneof({ weight: 9, arbitrary: fc.double({ min: atOrAboveSourced, max: r.max, noNaN: true }) }, { weight: 1, arbitrary: any })
            : any;
        override = percent.map((p) => ({ ingredientId: id, caffeinePercent: p }));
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
          // Modules are not offered in v3 (spec 14.5); validate rejects any.
          moduleIds: fc.constant<string[]>([]),
          capsuleSize: fc.constantFrom(...data.capsules.map((c) => c.id as CapsuleSizeId)),
          batchServings: fc.integer({ min: 10, max: 200 }),
          choices: choicesFor(baseId),
        })
        .map(({ choices, ...rest }): CalculatorInput => ({ ...rest, ...choices })),
    );

  /*
   * Spec 14.2 and 12.6 written out from the input and the data, never from the result, so the
   * properties below check the calculator against the spec rather than against itself.
   */
  const ingredientOf = (id: string) => data.ingredients.find((i) => i.id === id)!;
  const baseOf = (input: CalculatorInput) => data.bases.find((b) => b.id === input.baseId)!;
  const capsuleOf = (input: CalculatorInput) => data.capsules.find((c) => c.id === input.capsuleSize)!;
  const labelOf = (input: CalculatorInput, id: string) => (input.overrides ?? []).find((o) => o.ingredientId === id);
  const formChoiceIn = (input: CalculatorInput) =>
    baseOf(input)
      .recipe.map((e) => e.ingredient)
      .filter((id) => ingredientOf(id).formChoiceRequired === true);
  /** The same input in the default forms: no label value, the plain powder confirmed where a choice is required. */
  const withDefaultForms = (input: CalculatorInput): CalculatorInput => ({ ...input, overrides: [], confirmedDefaults: formChoiceIn(input) });

  /** Spec 14.2: an entry's dose in its default form at active fraction f (caffeine sources: powder at the sourced maximum). */
  const doseAt = (input: CalculatorInput, entry: { mg: number }, fraction: number) => {
    const total = baseOf(input).recipe.reduce((sum, e) => sum + e.mg, 0);
    return ((entry.mg * capsuleOf(input).fillMg) / total) * fraction;
  };
  /** Spec 12.6: the sourced maximum, unless a label value lies outside the sourced range; that is taken as exact. */
  const effectiveMaxMgPerG = (input: CalculatorInput, id: string) => {
    const sourced = ingredientOf(id).caffeineMgPerG!;
    const percent = labelOf(input, id)?.caffeinePercent;
    if (percent === undefined) return sourced.max;
    const mgPerG = percent * 10;
    return mgPerG >= sourced.min && mgPerG <= sourced.max ? sourced.max : mgPerG;
  };
  const extractRatioOf = (input: CalculatorInput, id: string) => labelOf(input, id)?.extractRatio ?? 1;
  /** Spec 14.2: the powder mass of an entry at active fraction f. A label value changes this mass, never the dose. */
  const massAt = (input: CalculatorInput, entry: { ingredient: string; mg: number }, fraction: number) => {
    const item = ingredientOf(entry.ingredient);
    const dose = doseAt(input, entry, fraction);
    if (item.role === 'caffeine_source') return (dose * item.caffeineMgPerG!.max) / effectiveMaxMgPerG(input, entry.ingredient);
    return dose / extractRatioOf(input, entry.ingredient);
  };
  /** Spec 14.3: caffeine at the upper bound at active fraction f. Label values never change it, so it follows from the data alone. */
  const specCaffeineAt = (input: CalculatorInput, fraction: number) =>
    baseOf(input).recipe.reduce((sum, e) => {
      const item = ingredientOf(e.ingredient);
      return item.role === 'caffeine_source' ? sum + (doseAt(input, e, fraction) * item.caffeineMgPerG!.max) / 1000 : sum;
    }, 0);
  const singleDoseLimit = (input: CalculatorInput) =>
    Math.min(SPEC_SINGLE_DOSE_MG, SPEC_MAX_MG_PER_KG * SPEC_TOLERANCE_FACTOR[input.tolerance] * input.weightKg);
  /**
   * Spec 14.3, automatic reduction: the requested mode fraction and the two limits on f, where
   * M1 and C1 are the active mass and the caffeine maximum at f = 1 with the label values.
   */
  const specLimits = (input: CalculatorInput) => {
    const m1 = baseOf(input).recipe.reduce((sum, e) => sum + massAt(input, e, 1), 0);
    const c1 = specCaffeineAt(input, 1);
    return { requested: SPEC_ACTIVE_FRACTION[input.mode], fill: capsuleOf(input).fillMg / m1, cap: singleDoseLimit(input) / c1, m1, c1 };
  };
  /** f = min(mode fraction, fillMg / M1, cap / C1). */
  const specFraction = (input: CalculatorInput) => {
    const l = specLimits(input);
    return Math.min(l.requested, l.fill, l.cap);
  };
  const doseOf = (input: CalculatorInput, entry: { mg: number }) => doseAt(input, entry, specFraction(input));
  const expectedMassOf = (input: CalculatorInput, entry: { ingredient: string; mg: number }) => massAt(input, entry, specFraction(input));
  /** A caffeine % label value below the sourced range: the only thing that needs more powder (spec 12.6). */
  const hasLabelBelowSourced = (input: CalculatorInput) =>
    (input.overrides ?? []).some((o) => {
      const sourced = ingredientOf(o.ingredientId).caffeineMgPerG;
      return o.caffeinePercent !== undefined && sourced !== undefined && o.caffeinePercent * 10 < sourced.min;
    });
  /** Whether some base and capsule at f = 1 exceed the lowest per-kg cap (40 kg, low tolerance), so caffeine_cap can bind. */
  const capCanBind = data.bases.some((b) =>
    data.capsules.some(
      (c) =>
        specCaffeineAt({ baseId: b.id, capsuleSize: c.id } as CalculatorInput, 1) > SPEC_MAX_MG_PER_KG * SPEC_TOLERANCE_FACTOR.low * 40,
    ),
  );
  /** Whether the data allows a label caffeine % below the sourced range for a caffeine source in some base. */
  const belowSourcedPossible = data.bases.some((b) =>
    b.recipe.some((e) => {
      const i = ingredientOf(e.ingredient);
      return i.caffeineOverridePercent !== undefined && i.caffeineMgPerG !== undefined && i.caffeineOverridePercent.min * 10 < i.caffeineMgPerG.min;
    }),
  );
  /**
   * An active's dose in one serving of a result: caffeine at the effective upper content for a
   * caffeine source, dried-material equivalents for an extract, the mass for everything else.
   */
  const activeDoseIn = (input: CalculatorInput, r: CalculatorResult, id: string) => {
    const mass = r.perServing.find((a) => a.ingredientId === id)!.mg;
    if (ingredientOf(id).role === 'caffeine_source') return (mass * effectiveMaxMgPerG(input, id)) / 1000;
    return mass * extractRatioOf(input, id);
  };

  const forEveryResult = (check: (input: CalculatorInput, result: CalculatorResult) => void) =>
    fc.assert(
      fc.property(validInput, (input) => {
        const outcome = calculate(input, data);
        // A mode too strong or a blend too big is reduced, never refused (spec 14.3); only a UL can refuse.
        if (outcome.kind === 'unfeasible') expect(outcome.reason).toBe('daily_limit_below_one');
        else expect(outcome.kind).toBe('ok');
        if (outcome.kind === 'ok') check(input, outcome.result);
      }),
      { numRuns },
    );

  /** The caffeine maximum per serving, or null when the outcome is not ok. */
  const deliveredFor = (input: CalculatorInput, patch: Partial<CalculatorInput>) => {
    const outcome = calculate({ ...input, ...patch }, data);
    return outcome.kind === 'ok' ? outcome.result.caffeinePerServingMg.max : null;
  };

  describe(`safety properties: ${label}`, () => {
    test('caffeine per serving never exceeds 200 mg nor 3 mg/kg × tolerance', () =>
      forEveryResult((input, r) => {
        expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(SPEC_SINGLE_DOSE_MG);
        expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(SPEC_MAX_MG_PER_KG * SPEC_TOLERANCE_FACTOR[input.tolerance] * input.weightKg);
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
        expect(perServing).toBeLessThanOrEqual(SPEC_MAX_MG_PER_KG * SPEC_TOLERANCE_FACTOR[input.tolerance] * input.weightKg + SLACK);
        expect(perServing * r.maxServingsPerDay).toBeLessThanOrEqual(SPEC_DAILY_MG + SLACK);
      }));

    test('batch amounts, after rounding, hold every UL (review F1)', () =>
      forEveryResult((input, r) => {
        // Written out from the input and data, not from the result's own recipeActives.
        const base = data.bases.find((b) => b.id === input.baseId)!;
        for (const e of base.recipe) {
          if (e.ulMgPerDay === undefined) continue;
          const line = r.batch.find((b) => b.ingredientId === e.ingredient);
          expect(line).toBeDefined();
          // An extract's mass is extract; its dose counts dried-material equivalents.
          const ratio = (input.overrides ?? []).find((o) => o.ingredientId === e.ingredient)?.extractRatio ?? 1;
          const perServingMg = ((line!.grams * 1000) / input.batchServings) * ratio;
          expect(perServingMg * r.maxServingsPerDay).toBeLessThanOrEqual(e.ulMgPerDay + SLACK);
        }
      }));

    test('a label caffeine % inside the sourced range is never assumed below the sourced maximum (spec 12.6)', () => {
      let inRange = 0;
      forEveryResult((input, r) => {
        for (const o of input.overrides ?? []) {
          const item = data.ingredients.find((i) => i.id === o.ingredientId);
          const sourced = item?.caffeineMgPerG;
          if (o.caffeinePercent === undefined || sourced === undefined) continue;
          if (o.caffeinePercent * 10 < sourced.min || o.caffeinePercent * 10 > sourced.max) continue;
          inRange += 1;
          // In range, the mass is the default-form mass: caffeine at the sourced maximum.
          const mg = r.perServing.find((a) => a.ingredientId === o.ingredientId)!.mg;
          const entry = data.bases.find((b) => b.id === input.baseId)!.recipe.find((e) => e.ingredient === o.ingredientId)!;
          expect(mg).toBeCloseTo(doseOf(input, entry), 9);
        }
      });
      const overridable = data.bases.some((b) =>
        b.recipe.some((e) => {
          const i = data.ingredients.find((x) => x.id === e.ingredient);
          const r = i?.caffeineOverridePercent;
          return r !== undefined && i!.caffeineMgPerG !== undefined && r.max * 10 >= i!.caffeineMgPerG.min && r.min * 10 <= i!.caffeineMgPerG.max;
        }),
      );
      if (overridable) expect(inRange).toBeGreaterThan(0);
    });

    test('one capsule per serving, filled to exactly fillMg, and nothing is negative (spec 14.1)', () =>
      forEveryResult((input, r) => {
        const capsule = data.capsules.find((c) => c.id === input.capsuleSize)!;
        expect(r.capsulesPerServing).toBe(1);
        const total = r.perServing.reduce((sum, a) => sum + a.mg, 0);
        expect(Math.abs(total - capsule.fillMg)).toBeLessThanOrEqual(capsule.fillMg * 1e-9);
        for (const a of r.perServing) expect(a.mg).toBeGreaterThanOrEqual(0);
        for (const b of r.batch) expect(b.grams).toBeGreaterThanOrEqual(0);
        // Every recipe entry has its spec 14.2 mass; the filler is the rest of the capsule.
        const base = baseOf(input);
        expect(r.perServing.map((a) => a.ingredientId)).toEqual([...base.recipe.map((e) => e.ingredient), base.filler]);
        for (const e of base.recipe) {
          const mg = r.perServing.find((a) => a.ingredientId === e.ingredient)!.mg;
          expect(Math.abs(mg - expectedMassOf(input, e)), e.ingredient).toBeLessThanOrEqual(expectedMassOf(input, e) * 1e-9);
        }
      }));

    test('no active rounds up in a batch, and none loses more than two rounding steps (review M5, F1)', () =>
      forEveryResult((input, r) => {
        // Every recipe entry, with a UL or without, must have its batch line.
        for (const e of baseOf(input).recipe) {
          const b = r.batch.find((line) => line.ingredientId === e.ingredient);
          expect(b, e.ingredient).toBeDefined();
          if (b === undefined) continue;
          // The same float expression as the unrounded batch amount: floor must never exceed it.
          const unrounded = (r.perServing.find((a) => a.ingredientId === e.ingredient)!.mg * input.batchServings) / 1000;
          expect(b.grams, e.ingredient).toBeLessThanOrEqual(unrounded);
          const step = unrounded >= 1 ? 0.01 : 0.001;
          expect(unrounded - b.grams, e.ingredient).toBeLessThan(2 * step);
        }
      }));

    // Restored after B12 left the recipe (owner, spec 14.4): every recipe active is at least 1 mg in
    // the smallest batch, so none may round to 0.
    test('no active rounds to 0 in a batch (review M5)', () =>
      forEveryResult((input, r) => {
        const roleOf = new Map(data.ingredients.map((i) => [i.id, i.role]));
        for (const b of r.batch) {
          if (roleOf.get(b.ingredientId) !== 'filler') expect(b.grams, b.ingredientId).toBeGreaterThan(0);
        }
      }));

    test('modes are ordered light ≤ balanced ≤ max', () =>
      fc.assert(
        fc.property(validInput, (input) => {
          const [light, balanced, max] = (['light', 'balanced', 'max'] as const).map((mode) => deliveredFor(input, { mode }));
          if (light !== null && balanced !== null) expect(light).toBeLessThanOrEqual(balanced);
          if (balanced !== null && max !== null) expect(balanced).toBeLessThanOrEqual(max);
        }),
        { numRuns },
      ));

    test('low tolerance never raises the dose', () =>
      fc.assert(
        fc.property(validInput, (input) => {
          const low = deliveredFor(input, { tolerance: 'low' });
          const normal = deliveredFor(input, { tolerance: 'normal' });
          if (low !== null && normal !== null) expect(low).toBeLessThanOrEqual(normal);
        }),
        { numRuns },
      ));

    test('the random inputs are not vacuous: most produce a result, and both reductions are seen', () => {
      // Guards against properties that pass only because nearly every input is skipped or never reduced.
      const inputs = fc.sample(validInput, 500);
      const results = inputs.flatMap((i) => {
        const o = calculate(i, data);
        return o.kind === 'ok' ? [o.result] : [];
      });
      expect(results.length).toBeGreaterThanOrEqual(350);
      const seen = (reason: string) => results.filter((r) => (r.reductionReasons as string[]).includes(reason)).length;
      if (capCanBind) expect(seen('caffeine_cap')).toBeGreaterThan(0);
      if (belowSourcedPossible) expect(seen('capsule_fill')).toBeGreaterThan(0);
      expect(results.some((r) => r.reductionReasons.length === 0)).toBe(true);
    });

    test('a label value never raises any active dose: each is at most the dose without label values (spec 14.2)', () => {
      let compared = 0;
      fc.assert(
        fc.property(validInput, (input) => {
          if ((input.overrides ?? []).length === 0) return;
          const labelled = calculate(input, data);
          if (labelled.kind !== 'ok') return;
          const plain = calculate(withDefaultForms(input), data);
          // A label value never turns a refused input into a result.
          expect(plain.kind).toBe('ok');
          if (plain.kind !== 'ok') return;
          compared += 1;
          const r = labelled.result;
          const p = plain.result;
          const atMost = (withLabel: number, without: number, what: string) =>
            expect(withLabel, what).toBeLessThanOrEqual(without * (1 + 1e-12));
          atMost(r.caffeinePerServingMg.max, p.caffeinePerServingMg.max, 'caffeine max per serving');
          // A label value that reduces the fraction (capsule_fill) makes each serving weaker, so more
          // servings may fit within the same daily caps, which hold either way (the daily properties).
          if (r.activeFraction === p.activeFraction) expect(r.maxServingsPerDay).toBeLessThanOrEqual(p.maxServingsPerDay);
          for (const e of baseOf(input).recipe) {
            // Caffeine sources: caffeine at the effective upper content; ginseng: root equivalent; vitamins: mass.
            atMost(activeDoseIn(input, r, e.ingredient), activeDoseIn(withDefaultForms(input), p, e.ingredient), e.ingredient);
          }
          for (const a of r.recipeActives) {
            atMost(a.rootEquivalentMg, p.recipeActives.find((x) => x.ingredientId === a.ingredientId)!.rootEquivalentMg, a.ingredientId);
          }
        }),
        { numRuns },
      );
      expect(compared).toBeGreaterThan(numRuns / 10);
    });

    test('the active fraction is never above the mode fraction (spec 14.3)', () =>
      forEveryResult((input, r) => {
        expect(r.requestedFraction).toBe(SPEC_ACTIVE_FRACTION[input.mode]);
        expect(r.activeFraction).toBeGreaterThan(0);
        expect(r.activeFraction).toBeLessThanOrEqual(r.requestedFraction);
      }));

    test('the active fraction is maximal: unless it is the mode fraction, 1e-6 more breaks a cap or the fill', () =>
      forEveryResult((input, r) => {
        if (r.activeFraction === r.requestedFraction) return;
        const { m1, c1 } = specLimits(input);
        const more = r.activeFraction * (1 + 1e-6);
        const breaksCap = c1 * more > singleDoseLimit(input);
        const breaksFill = m1 * more > capsuleOf(input).fillMg;
        expect(breaksCap || breaksFill, `f ${r.activeFraction} at ${input.weightKg} kg ${input.tolerance} ${input.mode}`).toBe(true);
      }));

    test('every cap holds after the reduction: caffeine, the capsule fill, and the filler is never negative', () =>
      forEveryResult((input, r) => {
        expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(singleDoseLimit(input));
        const capsule = capsuleOf(input);
        const filler = r.perServing.find((a) => a.ingredientId === baseOf(input).filler)!.mg;
        expect(filler).toBeGreaterThanOrEqual(0);
        const activeMg = r.perServing.reduce((sum, a) => sum + a.mg, 0) - filler;
        expect(activeMg).toBeLessThanOrEqual(capsule.fillMg * (1 + 1e-9));
        // The reduced fraction is the spec's, and the caffeine scales with it: f × C1.
        const f = specFraction(input);
        expect(Math.abs(r.activeFraction - f)).toBeLessThanOrEqual(f * 1e-9);
        expect(r.caffeinePerServingMg.max).toBeCloseTo(specCaffeineAt(input, r.activeFraction), 9);
      }));

    test('reductionReasons is exactly the set of binding constraints; fraction_reduced and suggestedMode follow', () =>
      forEveryResult((input, r) => {
        const l = specLimits(input);
        const f = r.activeFraction;
        // A limit binds when it is below the mode fraction and is the one that set f (both, on a tie).
        const binds = (limit: number) => limit < l.requested * (1 - 1e-9) && limit <= f * (1 + 1e-9);
        const expected = [...(binds(l.cap) ? ['caffeine_cap'] : []), ...(binds(l.fill) ? ['capsule_fill'] : [])];
        expect(r.reductionReasons).toEqual(expected);
        // Only a label caffeine % below the sourced range needs more powder than the default forms.
        if (r.reductionReasons.includes('capsule_fill')) expect(hasLabelBelowSourced(input)).toBe(true);
        const reduced = f < r.requestedFraction;
        expect(reduced).toBe(expected.length > 0);
        expect(r.warnings.includes('fraction_reduced')).toBe(reduced);
        const strongest = (['max', 'balanced', 'light'] as const).find((m) => SPEC_ACTIVE_FRACTION[m] <= f) ?? null;
        expect(r.suggestedMode).toBe(reduced ? strongest : null);
      }));

    /** Vyhláška č. 58/2018 Sb., příloha 1: Panax ginseng, dried root, max. 2000 mg per daily dose. */
    const SPEC_GINSENG_ROOT_MG_PER_DAY = 2000;

    test('every UL holds: servings × dose per recipe entry ≤ its UL', () =>
      forEveryResult((input, r) => {
        const base = data.bases.find((b) => b.id === input.baseId)!;
        for (const e of base.recipe) {
          if (e.ulMgPerDay !== undefined) expect(r.maxServingsPerDay * doseOf(input, e)).toBeLessThanOrEqual(e.ulMgPerDay * (1 + 1e-12));
        }
      }));

    test('ginseng never exceeds 2000 mg dried root per day, whatever the extract ratio', () =>
      forEveryResult((_, r) => {
        const ginseng = r.recipeActives.find((f) => f.ingredientId === 'panax_ginseng');
        if (ginseng) {
          expect(r.maxServingsPerDay * ginseng.rootEquivalentMg).toBeLessThanOrEqual(SPEC_GINSENG_ROOT_MG_PER_DAY);
          expect(ginseng.mg * ginseng.extractRatio).toBeCloseTo(ginseng.rootEquivalentMg, 9);
        }
      }));

    test('removing the form choice of any formChoiceRequired ingredient is invalid with form_choice_missing', () => {
      const requiredIn = (baseId: string) => {
        const base = data.bases.find((b) => b.id === baseId)!;
        return base.recipe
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
          const required = base.recipe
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
          const fixed = r.recipeActives.find((f) => f.ingredientId === row.ingredientId);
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
