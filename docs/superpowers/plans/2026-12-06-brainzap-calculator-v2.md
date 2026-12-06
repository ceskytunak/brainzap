# BrainZap Calculator v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use px-subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement spec §12. The changes are:
- Panax ginseng becomes a fixed active of the default base, capped at 2000 mg of dried root per day.
- Users can override caffeine content (%) or an extract ratio from a package label.
- The safety screen gets a new question for stomach ulcer or hyperthyroidism.

**Architecture:** Every change stays inside the boundaries Plan 1 built:
- The dataset schema gains three optional fields.
- `CalculatorInput` gains an optional `overrides` list.
- `calculate` works from *effective* values: label value if given, else data. Every hard cap from Plan 1 still applies to those effective values.
- The UI adds one collapsible fieldset and two result lines.
- The property suite generates overrides, so the caps are re-proven with them.

**Tech Stack:** As Plan 1. Astro 7, React 19, TypeScript 6, zod 4, Vitest 5 + fast-check 4, Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-brainzap-rework-design.md` §12 (12.1–12.4).

**Branch:** `feature/content-research` itself. It contains the Plan 1 code (PR #3), the spec §12 commits and Plan 2's research. Plan 2 only writes `docs/research/` meanwhile, so the two never touch the same files.

**Execution:** subagent-driven, model approach **A**. Code is given in full, so implementers run on Sonnet. Reviewers run on the most capable model. Units: 1, 2+3, 4, 5, 6+7, 8.

**Ground truth:** the repository files are the source of truth for Plan 1 code; this plan's snippets show only what changes. Hand-computed expectations below were computed independently in Python from the fixture values. If an implementation disagrees with them, the implementation is wrong.

---

## Decisions this plan makes inside the spec

1. **Fixed actives reuse the `module_active` role.** Ginseng is a non-caffeine active either way. A new role would add schema churn and give no safety benefit.
2. **UL is enforced per ingredient across base and modules.** If the same ingredient appears as a fixed active and in a module, the daily limit uses the summed dose and the smallest UL. Plan 1 checked each module entry separately; that is equivalent when ids are unique and safer when they are not.
3. **A fixed active's `mgPerServing` is in dried-material equivalents.** With an extract ratio `n`, the physical mass is `mgPerServing / n`. The dose and UL arithmetic always use `mgPerServing`, which never changes with `n`.
4. **A caffeine override replaces the whole range** with `[p·10, p·10]` mg/g. The result's min equals its max for that source.
5. **Override errors use field `overrides`** and a new code `not_overridable`. That code covers an id that is unknown or not in the chosen base, an ingredient without override bounds, and an entry with zero or two values. One error per code is reported.
6. **Overrides are cleared when the base changes** in the UI, because they are keyed to the base's ingredients.

---

### Task 1: New screening flag

**Files:**
- Modify: `src/data/constants.ts`, `src/i18n/ui.ts`, `src/content/pages/bezpecnost.md`, `src/components/Calculator/Calculator.test.tsx`

- [ ] **Step 1: Write the failing test.** Append to `Calculator.test.tsx`, inside the top-level file scope, after the existing tests. It has helpers `acknowledge()` (renders and clicks "Rozumím a chci pokračovat") and `fillWeightAndSubmit(weight)`; read them first and use them.

```tsx
test('the ulcer / hyperthyroidism question blocks the result', async () => {
  await acknowledge();
  await userEvent.click(screen.getByRole('checkbox', { name: /vředovou chorobu žaludku nebo dvanáctníku/ }));
  await fillWeightAndSubmit('80');
  expect(screen.getByRole('heading', { name: 'Směs vám nemůžeme spočítat' })).toBeTruthy();
  expect(screen.queryByText('Vaše směs')).toBeNull();
});
```

Run: `npx vitest run src/components` and confirm it fails because the checkbox does not exist.

- [ ] **Step 2: Add the flag.** In `src/data/constants.ts`, extend the array:

```ts
export const SCREENING_FLAGS = [
  'pregnancy_or_breastfeeding',
  'under_18',
  'heart_or_blood_pressure',
  'medication',
  'ulcer_or_hyperthyroidism',
] as const;
```

In `src/i18n/ui.ts`, add after `'calc.screening.medication'`:

```ts
  'calc.screening.ulcer_or_hyperthyroidism':
    'Mám vředovou chorobu žaludku nebo dvanáctníku, nebo zvýšenou činnost štítné žlázy',
```

In `src/content/pages/bezpecnost.md`, under `## Komu směs nepatří`, insert before the medication bullet:

```markdown
- lidem s vředovou chorobou žaludku nebo dvanáctníku a lidem se zvýšenou činností štítné žlázy,
```

- [ ] **Step 3: Verify.** Run `npx vitest run` and `npm run check`. Expected: all pass, and the property test "any screening flag always blocks" now also samples the new flag.

- [ ] **Step 4: Commit**

```bash
git add src/data/constants.ts src/i18n/ui.ts src/content/pages/bezpecnost.md src/components/Calculator/Calculator.test.tsx
git commit -m "feat(calculator): block on stomach ulcer or hyperthyroidism (spec 12.4)"
```

---

### Task 2: Schema fields for fixed actives and override bounds

**Files:**
- Modify: `src/data/schema.ts`, `src/data/schema.test.ts`

- [ ] **Step 1: Write failing tests.** Append to `src/data/schema.test.ts`. It already has `const clone = () => structuredClone(fixtureDataset);`, and the fixture already contains a `panax_ginseng` ingredient (role `module_active`).

```ts
describe('spec 12: fixed actives and override bounds', () => {
  const raw = () => clone() as any;
  const ing = (data: any, id: string) => data.ingredients.find((i: any) => i.id === id);
  const withGinseng = () => {
    const data = raw();
    data.bases[0].fixedActives = [{ ingredient: 'panax_ginseng', mgPerServing: 400, ulMgPerDay: 2000 }];
    return data;
  };

  test('a base may list fixed actives', () => {
    expect(() => parseDataset(withGinseng())).not.toThrow();
  });
  test('fixed actives must be module_active ingredients', () => {
    const data = withGinseng();
    data.bases[0].fixedActives = [{ ingredient: 'beetroot', mgPerServing: 400 }];
    expect(() => parseDataset(data)).toThrow(/expected module_active/);
  });
  test('fixed actives may not repeat an ingredient', () => {
    const data = withGinseng();
    data.bases[0].fixedActives.push({ ingredient: 'panax_ginseng', mgPerServing: 100 });
    expect(() => parseDataset(data)).toThrow(/listed twice/);
  });
  test('caffeineOverridePercent only on caffeine sources, within 0–100, min <= max', () => {
    const wrongRole = raw();
    ing(wrongRole, 'panax_ginseng').caffeineOverridePercent = { min: 1, max: 5 };
    expect(() => parseDataset(wrongRole)).toThrow(/only caffeine_source ingredients may declare caffeineOverridePercent/);
    const data = raw();
    ing(data, 'caffeine_anhydrous').caffeineOverridePercent = { min: 90, max: 101 };
    expect(() => parseDataset(data)).toThrow();
    ing(data, 'caffeine_anhydrous').caffeineOverridePercent = { min: 99, max: 98 };
    expect(() => parseDataset(data)).toThrow(/min must be <= max/);
    ing(data, 'caffeine_anhydrous').caffeineOverridePercent = { min: 90, max: 100 };
    expect(() => parseDataset(data)).not.toThrow();
  });
  test('extractRatioOverride only on module_active, at least 1, min <= max', () => {
    const data = raw();
    ing(data, 'panax_ginseng').extractRatioOverride = { min: 0.5, max: 4 };
    expect(() => parseDataset(data)).toThrow();
    ing(data, 'panax_ginseng').extractRatioOverride = { min: 5, max: 4 };
    expect(() => parseDataset(data)).toThrow(/min must be <= max/);
    ing(data, 'panax_ginseng').extractRatioOverride = { min: 1, max: 20 };
    expect(() => parseDataset(data)).not.toThrow();
    const wrongRole = raw();
    ing(wrongRole, 'beetroot').extractRatioOverride = { min: 1, max: 4 };
    expect(() => parseDataset(wrongRole)).toThrow(/only module_active ingredients may declare extractRatioOverride/);
  });
});
```

Run: `npx vitest run src/data/schema.test.ts`. Expected: FAIL, because the strict objects reject the unknown keys.

- [ ] **Step 2: Implement.** In `src/data/schema.ts`:

(a) In `ingredientSchema`'s `strictObject`, add after `caffeineMgPerG`:

```ts
    /** Allowed range for a caffeine % read off a package label (spec 12.2; caffeine sources only). */
    caffeineOverridePercent: z
      .strictObject({ min: z.number().positive(), max: z.number().positive().max(100) })
      .refine((r) => r.min <= r.max, 'caffeineOverridePercent.min must be <= max')
      .optional(),
    /** Allowed range for an extract ratio n:1 read off a label; 1 is the plain dried material (spec 12.2). */
    extractRatioOverride: z
      .strictObject({ min: z.number().min(1), max: z.number().min(1) })
      .refine((r) => r.min <= r.max, 'extractRatioOverride.min must be <= max')
      .optional(),
```

(b) In its `superRefine`, append:

```ts
    if (ingredient.role !== 'caffeine_source' && ingredient.caffeineOverridePercent !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['caffeineOverridePercent'],
        message: 'only caffeine_source ingredients may declare caffeineOverridePercent',
      });
    }
    if (ingredient.role !== 'module_active' && ingredient.extractRatioOverride !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['extractRatioOverride'],
        message: 'only module_active ingredients may declare extractRatioOverride',
      });
    }
```

(c) Extract the module ingredient entry shape so base and module share it. Above `baseSchema`:

```ts
/** A non-caffeine active at a fixed dose. `mgPerServing` counts dried-material equivalents (spec 12.1). */
const fixedDoseSchema = z.strictObject({
  ingredient: idSchema,
  mgPerServing: z.number().positive(),
  /** Tolerable upper intake (EFSA) or legal daily maximum for this ingredient, if one exists. */
  ulMgPerDay: z.number().positive().optional(),
});
```

In `baseSchema`, add after `caffeineShare`:

```ts
    /** Actives present at the same dose in every serving and mode, e.g. ginseng (spec 12.1). */
    fixedActives: z.array(fixedDoseSchema).optional(),
```

In `moduleSchema`, replace the inline `z.strictObject({ ingredient, mgPerServing, ulMgPerDay })` with `fixedDoseSchema`. The `.min(1)` stays.

(d) In `datasetSchema`'s `data.bases.forEach`, append:

```ts
      const fixed = base.fixedActives ?? [];
      fixed.forEach((entry, f) => expectRole(entry.ingredient, 'module_active', ['bases', b, 'fixedActives', f, 'ingredient']));
      expectUnique(fixed.map((entry) => entry.ingredient), ['bases', b, 'fixedActives']);
```

- [ ] **Step 3: Verify.** Run `npx vitest run` and `npm run check`. Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add src/data/schema.ts src/data/schema.test.ts
git commit -m "feat(data): allow fixed actives on bases and label-override bounds on ingredients"
```

---

### Task 3: Input type and validation for overrides

**Files:**
- Modify: `src/lib/calculator/types.ts`, `src/lib/calculator/validate.ts`, `src/lib/calculator/validate.test.ts`, `src/lib/calculator/__fixtures__/dataset.ts`

- [ ] **Step 1: Extend the fixture.** This is additive only: existing tests must not change. In `__fixtures__/dataset.ts`:
  - Add override bounds to three ingredients:
    - `caffeine_anhydrous`: `caffeineOverridePercent: { min: 90, max: 100 }`
    - `guarana`: `caffeineOverridePercent: { min: 1, max: 50 }`
    - `panax_ginseng`: `extractRatioOverride: { min: 1, max: 20 }`
  - Leave matcha without bounds: it is the "not overridable" case.
  - Append a second base:

```ts
    {
      id: 'with_ginseng',
      name: { cs: 'Se ženšenem' },
      filler: 'beetroot',
      caffeineShare: [{ ingredient: 'caffeine_anhydrous', share: 1 }],
      fixedActives: [{ ingredient: 'panax_ginseng', mgPerServing: 400, ulMgPerDay: 2000 }],
      ...approved(),
    },
```

- [ ] **Step 2: Types.** In `types.ts`:

```ts
/** A value the user read off the package of the product they bought (spec 12.2). Exactly one field is set. */
export interface IngredientOverride {
  ingredientId: string;
  /** Caffeine content in % (caffeine sources). Taken as exact. */
  caffeinePercent?: number;
  /** Extract ratio n for an n:1 extract (fixed actives). 1 = plain dried material. */
  extractRatio?: number;
}
```

Add to `CalculatorInput`, after `batchServings`:

```ts
  /** Optional label values; omitted or empty means the dataset defaults. */
  overrides?: IngredientOverride[];
```

Extend `InputError['code']` to `'out_of_range' | 'not_integer' | 'unknown_id' | 'duplicate' | 'not_overridable'`.

Add to `CalculatorResult`, after `perServing`:

```ts
  /**
   * The base's fixed actives. `mg` is the mass that goes into the blend; `rootEquivalentMg`
   * is the dose in dried-material equivalents, which the UL counts.
   */
  fixedActives: { ingredientId: string; mg: number; rootEquivalentMg: number; extractRatio: number }[];
  /** The label values used, echoed so the UI can say the result depends on them. */
  labelValues: IngredientOverride[];
```

- [ ] **Step 3: Failing tests.** Append to `validate.test.ts`. Its valid input constant is named `valid`:

```ts
describe('validateInput: overrides (spec 12.2)', () => {
  const g = { ...valid, baseId: 'with_ginseng' };
  const codes = (overrides: unknown) =>
    validateInput({ ...g, overrides } as CalculatorInput, fixtureDataset).filter((e) => e.field === 'overrides').map((e) => e.code);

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
    expect(codes([{ ingredientId: 'guarana', caffeinePercent: 10 }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'nope', caffeinePercent: 10 }])).toEqual(['not_overridable']);
    expect(
      validateInput({ ...valid, baseId: 'easy', overrides: [{ ingredientId: 'matcha', caffeinePercent: 3 }] }, fixtureDataset)
        .map((e) => e.code),
    ).toEqual(['not_overridable']);
  });
  test('the wrong kind of value, none, or both is not overridable', () => {
    expect(codes([{ ingredientId: 'panax_ginseng', caffeinePercent: 3 }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'caffeine_anhydrous' }])).toEqual(['not_overridable']);
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99, extractRatio: 2 }])).toEqual(['not_overridable']);
  });
  test('the same ingredient twice is a duplicate; each code is reported once', () => {
    expect(codes([{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99 }, { ingredientId: 'caffeine_anhydrous', caffeinePercent: 98 }])).toEqual(['duplicate']);
    expect(codes([{ ingredientId: 'nope', caffeinePercent: 1 }, { ingredientId: 'nope2', caffeinePercent: 1 }])).toEqual(['not_overridable']);
  });
  test('a non-array overrides value fails closed', () => {
    expect(codes('caffeine')).toEqual(['not_overridable']);
    expect(codes([null])).toEqual(['not_overridable']);
  });
});
```

Run `npx vitest run src/lib/calculator/validate.test.ts`. Expected: FAIL.

- [ ] **Step 4: Implement.** In `validate.ts`, before `return errors;`:

```ts
  const overrides: unknown = input.overrides ?? [];
  const report = (code: InputError['code']) => {
    if (!errors.some((e) => e.field === 'overrides' && e.code === code)) errors.push({ field: 'overrides', code });
  };
  if (!Array.isArray(overrides)) {
    report('not_overridable');
  } else {
    const base = data.bases.find((b) => b.id === input.baseId);
    const inBase = new Set(
      base ? [...base.caffeineShare.map((e) => e.ingredient), ...(base.fixedActives ?? []).map((e) => e.ingredient)] : [],
    );
    const inRange = (value: unknown, r: { min: number; max: number }) =>
      typeof value === 'number' && Number.isFinite(value) && value >= r.min && value <= r.max;
    const seen = new Set<string>();
    for (const o of overrides as unknown[]) {
      const entry = (o ?? {}) as Partial<IngredientOverride>;
      const ingredient = data.ingredients.find((i) => i.id === entry.ingredientId);
      if (ingredient === undefined || !inBase.has(ingredient.id)) {
        report('not_overridable');
        continue;
      }
      if (seen.has(ingredient.id)) report('duplicate');
      seen.add(ingredient.id);
      const hasPercent = entry.caffeinePercent !== undefined;
      const hasRatio = entry.extractRatio !== undefined;
      const bounds = hasPercent ? ingredient.caffeineOverridePercent : ingredient.extractRatioOverride;
      if (hasPercent === hasRatio || bounds === undefined) report('not_overridable');
      else if (!inRange(hasPercent ? entry.caffeinePercent : entry.extractRatio, bounds)) report('out_of_range');
    }
  }
```

Import `IngredientOverride` as a type from `./types`.

- [ ] **Step 5: Verify.** Run `npx vitest run` and `npm run check`. Expected: all pass. TypeScript will flag `calculate.ts` for the two new required result fields; Task 4 adds them. If that blocks `npm run check`, add `fixedActives: [], labelValues: []` to the result literal in `calculate.ts` temporarily. Task 4 replaces it.

- [ ] **Step 6: Commit**

```bash
git add src/lib/calculator src/data
git commit -m "feat(calculator): accept and validate label-value overrides"
```

---

### Task 4: Calculation with fixed actives and effective values

**Files:**
- Modify: `src/lib/calculator/calculate.ts`, `src/lib/calculator/calculate.test.ts`

- [ ] **Step 1: Failing tests.** Append to `calculate.test.ts`. The expected numbers were computed independently from the fixture:
  - anhydrous 1015 mg/g max and 985 min, density 0.4;
  - ginseng density 0.45;
  - beetroot density 0.55;
  - 00 capsule 0.95 ml × 0.9.

```ts
describe('calculate: fixed actives and overrides (spec 12)', () => {
  const g: CalculatorInput = { ...baseInput, baseId: 'with_ginseng' };

  test('ginseng sits in every serving at its fixed dose (80 kg balanced, 00)', () => {
    const r = ok(g);
    const mg = (id: string) => r.perServing.find((a) => a.ingredientId === id)!.mg;
    expect(r.caffeineTargetMg).toBeCloseTo(140, 9);
    expect(mg('caffeine_anhydrous')).toBeCloseTo(137.931, 3);
    expect(mg('panax_ginseng')).toBeCloseTo(400, 9);
    expect(r.capsulesPerServing).toBe(2);
    expect(mg('beetroot')).toBeCloseTo(261.956, 3);
    expect(r.fixedActives).toEqual([{ ingredientId: 'panax_ginseng', mg: 400, rootEquivalentMg: 400, extractRatio: 1 }]);
    expect(r.maxServingsPerDay).toBe(2);
    expect(r.labelValues).toEqual([]);
  });

  test('the ginseng dose is the same in every mode', () => {
    for (const mode of ['light', 'balanced', 'max'] as const) {
      expect(ok({ ...g, mode }).fixedActives[0]!.rootEquivalentMg).toBe(400);
    }
  });

  test('an extract ratio shrinks the mass, not the dose (4:1 → 100 mg, one capsule)', () => {
    const r = ok({ ...g, overrides: [{ ingredientId: 'panax_ginseng', extractRatio: 4 }] });
    expect(r.fixedActives).toEqual([{ ingredientId: 'panax_ginseng', mg: 100, rootEquivalentMg: 400, extractRatio: 4 }]);
    expect(r.capsulesPerServing).toBe(1);
    expect(r.perServing.find((a) => a.ingredientId === 'beetroot')!.mg).toBeCloseTo(158.373, 3);
    expect(r.labelValues).toEqual([{ ingredientId: 'panax_ginseng', extractRatio: 4 }]);
  });

  test('a caffeine % override is taken as exact: min = max = target', () => {
    const r = ok({ ...g, overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 99.7 }] });
    expect(r.perServing.find((a) => a.ingredientId === 'caffeine_anhydrous')!.mg).toBeCloseTo(140.4213, 3);
    expect(r.caffeinePerServingMg.min).toBeCloseTo(140, 9);
    expect(r.caffeinePerServingMg.max).toBeCloseTo(140, 9);
  });

  test('the fixed-active UL limits servings per day (800 mg root → 2000 / 800 → 2)', () => {
    const data = structuredClone(fixtureDataset);
    data.bases.find((b) => b.id === 'with_ginseng')!.fixedActives![0]!.mgPerServing = 800;
    const outcome = calculate({ ...g, weightKg: 40, mode: 'light' }, data);
    expect(outcome.kind).toBe('ok');
    if (outcome.kind === 'ok') {
      // Caffeine alone would allow the practical ceiling of 3 (40 mg per serving).
      expect(outcome.result.maxServingsPerDay).toBe(2);
      expect(outcome.result.capsulesPerServing).toBe(3);
    }
  });

  test('a UL is enforced on the summed dose when base and module share an ingredient', () => {
    const data = structuredClone(fixtureDataset);
    data.modules.find((m) => m.id === 'ginseng')!.ingredients[0]!.ulMgPerDay = 2000;
    // 400 mg (base) + 300 mg (module) = 700 mg per serving → 2000 / 700 = 2.86 → 2.
    // Checked per module entry alone it would be 2000 / 300 → 3 (capped), so this pins the summing.
    data.modules.find((m) => m.id === 'ginseng')!.ingredients[0]!.mgPerServing = 300;
    const outcome = calculate({ ...g, weightKg: 40, mode: 'light', moduleIds: ['ginseng'] }, data);
    expect(outcome.kind).toBe('ok');
    if (outcome.kind === 'ok') expect(outcome.result.maxServingsPerDay).toBe(2);
  });

  test('dilution warning follows the effective content', () => {
    const data = structuredClone(fixtureDataset);
    data.bases.push({ id: 'guarana_only', name: { cs: 'G' }, filler: 'beetroot', caffeineShare: [{ ingredient: 'guarana', share: 1 }], status: 'approved', sources: data.bases[0]!.sources });
    const input: CalculatorInput = { ...baseInput, baseId: 'guarana_only', weightKg: 40, mode: 'light', tolerance: 'low' };
    const plain = calculate(input, data);
    const extract = calculate({ ...input, overrides: [{ ingredientId: 'guarana', caffeinePercent: 50 }] }, data);
    expect(plain.kind === 'ok' && plain.result.warnings.includes('geometric_dilution')).toBe(false);
    expect(extract.kind === 'ok' && extract.result.warnings.includes('geometric_dilution')).toBe(true);
  });

  test('invalid overrides are reported, not computed', () => {
    expect(calculate({ ...g, overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 120 }] }, fixtureDataset)).toEqual({
      kind: 'invalid',
      errors: [{ field: 'overrides', code: 'out_of_range' }],
    });
  });

  test('bases without fixed actives report none', () => {
    expect(ok(baseInput).fixedActives).toEqual([]);
  });
});
```

Run `npx vitest run src/lib/calculator/calculate.test.ts`. Expected: FAIL on the new tests, with the old tests still passing.

- [ ] **Step 2: Implement** in `calculate.ts`.

(a) After the `ingredient` helper:

```ts
  const overrides = input.overrides ?? [];
  const overrideFor = (id: string) => overrides.find((o) => o.ingredientId === id);
  /** Label value if the user gave one (taken as exact), else the sourced range (spec 12.2). */
  const effectiveCaffeine = (i: Ingredient) => {
    const percent = overrideFor(i.id)?.caffeinePercent;
    return percent !== undefined ? { min: percent * 10, max: percent * 10 } : caffeineRange(i);
  };
```

(b) In step 4, replace `const range = caffeineRange(ingredient(id));` with `const range = effectiveCaffeine(ingredient(id));`.

(c) Before step 5 ("Modules at fixed doses"), add:

```ts
  // 4b. Fixed actives of the base: same dose in every mode. The dose counts
  //     dried-material equivalents; an n:1 extract only shrinks the mass (spec 12.1).
  const fixedActives = (base.fixedActives ?? []).map((entry) => {
    const extractRatio = overrideFor(entry.ingredient)?.extractRatio ?? 1;
    const mg = entry.mgPerServing / extractRatio;
    add(entry.ingredient, mg);
    return { ingredientId: entry.ingredient, mg, rootEquivalentMg: entry.mgPerServing, extractRatio };
  });
```

(d) Replace the module UL loop in step 7 (the `for (const module of modules) { for (const entry of module.ingredients) { if (entry.ulMgPerDay …` block) with:

```ts
  // Per ingredient, across base and modules: summed dose against the smallest UL.
  const doseById = new Map<string, number>();
  const ulById = new Map<string, number>();
  for (const entry of [...(base.fixedActives ?? []), ...modules.flatMap((m) => m.ingredients)]) {
    doseById.set(entry.ingredient, (doseById.get(entry.ingredient) ?? 0) + entry.mgPerServing);
    if (entry.ulMgPerDay !== undefined) {
      ulById.set(entry.ingredient, Math.min(ulById.get(entry.ingredient) ?? Infinity, entry.ulMgPerDay));
    }
  }
  for (const [id, ul] of ulById) {
    maxServingsPerDay = Math.min(maxServingsPerDay, maxWholeUnits(ul, doseById.get(id)!, MAX_SERVINGS_PER_DAY));
  }
```

(e) In the dilution check, replace `caffeineRange(ingredient(id)).max` with `effectiveCaffeine(ingredient(id)).max`.

(f) In the returned `result`, add `fixedActives` and `labelValues: overrides.map((o) => ({ ...o }))`, and remove any temporary placeholders from Task 3.

- [ ] **Step 3: Verify.** Run `npx vitest run` and `npm run check`. Expected: all pass, including every Plan 1 test unchanged.

- [ ] **Step 4: Commit**

```bash
git add src/lib/calculator
git commit -m "feat(calculator): fixed actives, extract ratios and label caffeine values"
```

---

### Task 5: Safety properties with overrides and fixed actives

**Files:**
- Modify: `src/lib/calculator/safetyProperties.ts`

- [ ] **Step 1: Generate overrides.** Replace the `validInput` arbitrary with a version that picks a base first and then optional label values for that base's overridable ingredients:

```ts
  const overridesFor = (baseId: string): fc.Arbitrary<IngredientOverride[]> => {
    const base = data.bases.find((b) => b.id === baseId)!;
    const ids = [...base.caffeineShare.map((e) => e.ingredient), ...(base.fixedActives ?? []).map((e) => e.ingredient)];
    const options = ids.flatMap((id) => {
      const i = data.ingredients.find((x) => x.id === id)!;
      if (i.caffeineOverridePercent) {
        const r = i.caffeineOverridePercent;
        return [fc.option(fc.double({ min: r.min, max: r.max, noNaN: true }).map((p) => ({ ingredientId: id, caffeinePercent: p })), { nil: undefined })];
      }
      if (i.extractRatioOverride) {
        const r = i.extractRatioOverride;
        return [fc.option(fc.double({ min: r.min, max: r.max, noNaN: true }).map((n) => ({ ingredientId: id, extractRatio: n })), { nil: undefined })];
      }
      return [];
    });
    return fc.tuple(...options).map((list) => list.filter((o): o is IngredientOverride => o !== undefined));
  };

  const validInput: fc.Arbitrary<CalculatorInput> = fc
    .constantFrom(...data.bases.map((b) => b.id))
    .chain((baseId) =>
      fc.record({
        weightKg: fc.double({ min: 40, max: 150, noNaN: true }),
        mode: fc.constantFrom<Mode>('light', 'balanced', 'max'),
        tolerance: fc.constantFrom<Tolerance>('low', 'normal'),
        screening: fc.constant([]),
        baseId: fc.constant(baseId),
        moduleIds: fc.subarray(data.modules.map((m) => m.id)),
        capsuleSize: fc.constantFrom(...data.capsules.map((c) => c.id as CapsuleSizeId)),
        batchServings: fc.integer({ min: 10, max: 200 }),
        overrides: overridesFor(baseId),
      }),
    );
```

`fc.tuple()` with no arguments yields `[]`, so a base without overridable ingredients produces `overrides: []`. Import `IngredientOverride` as a type.

- [ ] **Step 2: Effective content in the batch property.** In "batch caffeine, after rounding…", build `contentMax` from the input's label values first:

```ts
        const contentMax = new Map(data.ingredients.map((i) => [i.id, i.caffeineMgPerG?.max ?? 0]));
        for (const o of input.overrides ?? []) if (o.caffeinePercent !== undefined) contentMax.set(o.ingredientId, o.caffeinePercent * 10);
```

- [ ] **Step 3: New properties.** Add inside the `describe`:

```ts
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
```

- [ ] **Step 4: Mutation check.** Do each change, run `npx vitest run src/lib/calculator/calculate.property.test.ts`, record the number of failed tests, and revert with `git checkout src/lib/calculator/calculate.ts`.

| Mutation in `calculate.ts` | Expected |
|---|---|
| In `effectiveCaffeine`, use `percent * 9` instead of `percent * 10` | ≥ 1 failed (per-serving cap) |
| In 4b, `const mg = entry.mgPerServing` (ignore the ratio) | ≥ 1 failed (capsule fit, or ratio identity) |
| Delete the `for (const [id, ul] of ulById)` loop | ≥ 1 failed (UL property) |

Then run `git diff --exit-code src/lib/calculator/calculate.ts`.

- [ ] **Step 5: Verify and commit.** Run `npx vitest run` and `npm run check`.

```bash
git add src/lib/calculator/safetyProperties.ts
git commit -m "test(calculator): prove caps and ULs hold with label overrides and fixed actives"
```

---

### Task 4b: Review fixes and explicit form choice (spec §12.5)

Added after review of Tasks 1–5 and owner decisions of 2026-12-06. Model: most capable (design judgment). Read spec §12.5 in `docs/superpowers/specs/2026-12-06-brainzap-rework-design.md` first.

**Files:** `src/data/schema.ts`, `src/data/schema.test.ts`, `src/lib/calculator/types.ts`, `src/lib/calculator/validate.ts`, `src/lib/calculator/validate.test.ts`, `src/lib/calculator/calculate.ts`, `src/lib/calculator/calculate.test.ts`, `src/lib/calculator/__fixtures__/dataset.ts`, `src/lib/calculator/safetyProperties.ts`, `src/lib/calculator/calculate.property.test.ts`.

Use TDD for every requirement: write the test, watch it fail, implement, then watch it pass. Existing tests may be **adapted** only where a requirement below changes the contract. List each adapted test in the report and give the reason.

**R1. A fixed active may never appear in a module (review I1).** Add a dataset refinement: no module ingredient may be the `fixedActives` ingredient of any base. Its message must contain `is a fixed active of base`.

The fixture breaks this rule today, because module `ginseng` contains `panax_ginseng`. Fix the fixture this way:
- Add an ingredient `bacopa` (`module_active`, density 0.5).
- Replace module `ginseng` with module `bacopa` (500 mg, contraindications `['medication']`).
- Update the tests that referred to the `ginseng` module.

The Task 4 test "a UL is enforced on the summed dose when base and module share an ingredient" is now impossible by schema. Rewrite it so that two modules share an ingredient, for example both containing `vitamin_b6`, and keep the property it pins: the doses are summed against the smallest UL.

**R2. `extractRatioOverride` is allowed only on ingredients that are in some base's `fixedActives` (review M3).** Message: `extractRatioOverride is only for fixed actives`.

**R3. New ingredient field `formChoiceRequired?: boolean` (spec §12.5).** It is allowed only when the ingredient declares `caffeineOverridePercent` or `extractRatioOverride`. Message: `formChoiceRequired needs override bounds`.

The fixture's `panax_ginseng` gets:
- `formChoiceRequired: true`
- `extractRatioOverride: { min: 1, max: 7 }`, the owner-approved range. The 4:1 tests still apply.

**R4. Input `confirmedDefaults?: string[]`.** These are the ids for which the user explicitly chose "plain powder with the default content". `validateInput` checks the following:
- For every ingredient in the chosen base with `formChoiceRequired`, exactly one of these is true: its id is in `confirmedDefaults`, or it has an override.
  - Neither → `{ field: 'overrides', code: 'form_choice_missing', ingredientId }`.
  - Both → `not_overridable` with that `ingredientId`.
- A `confirmedDefaults` entry that is not a `formChoiceRequired` ingredient of the chosen base → `not_overridable`.
- `confirmedDefaults` that is not an array of strings → `not_overridable`.
- A repeated id → `duplicate`.

Add `'form_choice_missing'` to the `InputError` codes.

Tests that use `with_ginseng` without a choice now fail validation. Add `confirmedDefaults: ['panax_ginseng']`, or an override, to those tests; this is the intended contract change.

**R5. `InputError.ingredientId?: string` (review I2).**
- Errors on `overrides` carry the ingredient id whenever the offending entry has a string `ingredientId`.
- Deduplicate per `(code, ingredientId)` instead of per code.
- Errors with no id, such as a non-array input, carry none.

**R6. Read each label value once, from own properties only (review M1).** Export a helper from `validate.ts`:

```ts
export function ownOverrides(raw: unknown): IngredientOverride[] | null
```

- It returns plain copies that keep only own `ingredientId`, `caffeinePercent` and `extractRatio` (use `Object.hasOwn`).
- It returns `null` when `raw` is not an array (`undefined` → `[]`).
- Both `validateInput` and `calculate` use it, so the values that are validated are the ones computed with.
- `labelValues` in the result comes from it.
- Add tests:
  - With `Object.prototype.caffeinePercent` polluted, an entry lacking its own value is `not_overridable`. Clean up in `finally`.
  - A getter that changes its value between reads cannot pass validation with one value and compute with another.

**R7. The UL loop must be covered by properties (Task 5 mutation 3 survived).** In `calculate.property.test.ts`, add a second `describeSafetyProperties` run on a fixture variant whose ULs bind:
- `with_ginseng` fixed active `ulMgPerDay` = 800, so at most 2 servings a day at 400 mg.
- The `vitamin_b6` UL = 2.8 mg, so at most 2 a day at 1.4 mg.

Then do the mutation check again: delete the `for (const [id, ul] of ulById)` loop in `calculate.ts`, run the property file, and confirm at least one test fails. Revert, then run `git diff --exit-code src/lib/calculator/calculate.ts`.

**R8. Property generator.** For each `formChoiceRequired` ingredient of the base, generate either an override or a confirmed default, never neither. Add a property: removing the choice for any `formChoiceRequired` ingredient makes the outcome `invalid` with `form_choice_missing`.

**Verify.** Run `npx vitest run` and `npm run check` (0 errors).

**Commits.** Make one commit per R-group:
- R1–R3: `feat(data): forbid fixed actives in modules; formChoiceRequired`
- R4–R6: `feat(calculator): require an explicit form choice; per-ingredient override errors`
- R7–R8: `test(calculator): cover binding ULs and missing form choices`

---

### Task 6: Seed data: ginseng in the default base

**Files:**
- Modify: `src/data/ingredients.yaml`, `src/data/bases.yaml`

These are **draft** values. Plan 2 replaces them with researched, owner-approved numbers. The production gate refuses them until then.

- [ ] **Step 1:** Append to `ingredients.yaml`:

```yaml
- id: panax_ginseng
  name: { cs: Ženšen pravý (kořen) }
  role: module_active
  bulkDensityGPerMl: 0.45
  extractRatioOverride: { min: 1, max: 7 }
  formChoiceRequired: true
  status: draft
  sources: []
```

Add `caffeineOverridePercent: { min: 90, max: 100 }` to `caffeine_anhydrous`.

- [ ] **Step 2:** In `bases.yaml`, add to `easy`, after `caffeineShare`:

```yaml
  fixedActives:
    - { ingredient: panax_ginseng, mgPerServing: 600, ulMgPerDay: 2000 }
```

- [ ] **Step 3: Verify.** Run `npx vitest run`. The published-data property suite now includes ginseng and the override generator. Run `npm run build`: expected 9 pages. Run `BRAINZAP_REQUIRE_APPROVED=1 npm run build`: expected exit 1, and the refusal now lists `ingredient:panax_ginseng` too.

- [ ] **Step 4: Commit**

```bash
git add src/data/ingredients.yaml src/data/bases.yaml
git commit -m "feat(data): add draft ginseng as a fixed active of the default base"
```

---

### Task 7: UI: label values and fixed-active lines

> **Superseded in part by Task 4b and spec §12.5.** A `formChoiceRequired` ingredient is shown OUTSIDE the `<details>`. It is a required radio group, "{name}: jakou formu máte?", with two options and neither preselected: „Prášek ze sušeného kořene (běžná forma)“ and „Extrakt – zadám poměr z obalu“. Choosing the extract reveals the ratio input. The choice is sent as `confirmedDefaults` or as an override. Errors are shown per ingredient through `InputError.ingredientId`: `aria-invalid` only on the offending field, and a message `calc.invalid.form_choice_missing` = „Vyberte, jakou formu {name} máte.“ The snippets below are a starting point; adapt them to this.

**Files:**
- Modify: `src/components/Calculator/CalculatorForm.tsx`, `src/components/Calculator/CalculatorOutcomeView.tsx`, `src/i18n/ui.ts`, `src/components/Calculator/Calculator.test.tsx`

- [ ] **Step 1: Strings.** Add to `ui.ts`:

```ts
  'calc.override.legend': 'Údaje z obalu (nepovinné)',
  'calc.override.intro':
    'Pokud máte surovinu s jiným obsahem, než je běžný, opište údaj z obalu. Prázdné pole znamená výchozí hodnotu.',
  'calc.override.caffeine': '{name}: obsah kofeinu v % (výchozí {min}–{max} %, povoleno {allowedMin}–{allowedMax} %)',
  'calc.override.ratio': '{name}: poměr extraktu, např. 4 pro 4:1 (výchozí 1 = sušený kořen, povoleno {allowedMin}–{allowedMax})',
  'calc.invalid.overrides': 'Některý údaj z obalu je mimo povolený rozsah nebo ho nelze použít.',
  'calc.result.labelValues': 'Použité údaje z obalu: {list}. Výsledek je přesný jen tak, jak přesný je údaj na obalu.',
  'calc.result.labelValue.caffeine': '{name} {percent} % kofeinu',
  'calc.result.labelValue.ratio': '{name} extrakt {ratio}:1',
  'calc.result.fixedActive': '{name}: {mg} mg na dávku, odpovídá {rootMg} mg sušeného kořene.',
```

Change `'calc.warning.daily_limit_low'` to `'Kvůli denním limitům složek užívejte nejvýše jednu dávku denně.'`. The limit may now come from the base as well as from modules.

- [ ] **Step 2: Failing component tests.** Append to `Calculator.test.tsx`. The fixture's first base is `easy`, and the base select appears because the fixture has two bases.

```tsx
describe('label values (spec 12.2)', () => {
  async function openWith(baseName: string) {
    const user = userEvent.setup();
    await acknowledge();
    await user.selectOptions(screen.getByLabelText('Základ'), baseName);
    await user.type(screen.getByLabelText(/Hmotnost/), '80');
    return user;
  }

  test('the fieldset offers only the chosen base’s overridable ingredients', async () => {
    await openWith('Se ženšenem');
    expect(screen.getByLabelText(/Kofein bezvodý: obsah kofeinu v %/)).toBeTruthy();
    expect(screen.getByLabelText(/Ženšen: poměr extraktu/)).toBeTruthy();
    expect(screen.queryByLabelText(/Guarana: obsah kofeinu/)).toBeNull();
  });

  test('a label value is used and echoed, with the accuracy note', async () => {
    const user = await openWith('Se ženšenem');
    await user.type(screen.getByLabelText(/Ženšen: poměr extraktu/), '4');
    await user.type(screen.getByLabelText(/Kofein bezvodý: obsah kofeinu v %/), '99,7');
    await user.click(screen.getByRole('button', { name: 'Spočítat směs' }));
    expect(screen.getByText(/Použité údaje z obalu: .*Kofein bezvodý 99,7 % kofeinu.*Ženšen extrakt 4:1/)).toBeTruthy();
    expect(screen.getByText(/Výsledek je přesný jen tak, jak přesný je údaj na obalu/)).toBeTruthy();
    expect(screen.getByText('Ženšen: 100 mg na dávku, odpovídá 400 mg sušeného kořene.')).toBeTruthy();
  });

  test('without label values there is no echo line, but the fixed active is listed', async () => {
    const user = await openWith('Se ženšenem');
    await user.click(screen.getByRole('button', { name: 'Spočítat směs' }));
    expect(screen.queryByText(/Použité údaje z obalu/)).toBeNull();
    expect(screen.getByText('Ženšen: 400 mg na dávku, odpovídá 400 mg sušeného kořene.')).toBeTruthy();
  });

  test('an out-of-range or malformed label value is explained, not computed', async () => {
    const user = await openWith('Se ženšenem');
    await user.type(screen.getByLabelText(/Kofein bezvodý: obsah kofeinu v %/), '120');
    await user.click(screen.getByRole('button', { name: 'Spočítat směs' }));
    expect(screen.getByText('Některý údaj z obalu je mimo povolený rozsah nebo ho nelze použít.')).toBeTruthy();
    expect(screen.queryByText('Vaše směs')).toBeNull();
    await user.clear(screen.getByLabelText(/Kofein bezvodý: obsah kofeinu v %/));
    await user.type(screen.getByLabelText(/Kofein bezvodý: obsah kofeinu v %/), '99%');
    await user.click(screen.getByRole('button', { name: 'Spočítat směs' }));
    expect(screen.queryByText('Vaše směs')).toBeNull();
  });

  test('changing the base clears typed label values', async () => {
    const user = await openWith('Se ženšenem');
    await user.type(screen.getByLabelText(/Ženšen: poměr extraktu/), '4');
    await user.selectOptions(screen.getByLabelText('Základ'), 'Easy');
    await user.selectOptions(screen.getByLabelText('Základ'), 'Se ženšenem');
    expect((screen.getByLabelText(/Ženšen: poměr extraktu/) as HTMLInputElement).value).toBe('');
  });
});
```

Run `npx vitest run src/components`. Expected: FAIL.

- [ ] **Step 3: Form.** In `CalculatorForm.tsx`:

(a) Add state: `const [labelValues, setLabelValues] = useState<Record<string, string>>({});`. In the base select's `onChange`, also call `setLabelValues({})`.

(b) Compute the overridable ingredients of the chosen base:

```tsx
  const base = dataset.bases.find((b) => b.id === baseId);
  const overridable = base
    ? [...base.caffeineShare.map((e) => e.ingredient), ...(base.fixedActives ?? []).map((e) => e.ingredient)]
        .map((id) => dataset.ingredients.find((i) => i.id === id)!)
        .filter((i) => i.caffeineOverridePercent !== undefined || i.extractRatioOverride !== undefined)
    : [];
  const decimal = (text: string) => {
    const m = /^\s*(\d{1,3})(?:[.,](\d{1,2}))?\s*$/.exec(text);
    return m ? Number(`${m[1]}.${m[2] ?? '0'}`) : Number.NaN;
  };
```

(c) In `handleSubmit`, add to the submitted input:

```tsx
      overrides: overridable
        .filter((i) => (labelValues[i.id] ?? '').trim() !== '')
        .map((i) =>
          i.caffeineOverridePercent !== undefined
            ? { ingredientId: i.id, caffeinePercent: decimal(labelValues[i.id]!) }
            : { ingredientId: i.id, extractRatio: decimal(labelValues[i.id]!) },
        ),
```

(d) Render after the base select and before the modules fieldset:

```tsx
      {overridable.length > 0 && (
        <details className="calc-overrides">
          <summary>{t(locale, 'calc.override.legend')}</summary>
          <fieldset>
            <legend>{t(locale, 'calc.override.legend')}</legend>
            <p>{t(locale, 'calc.override.intro')}</p>
            {overridable.map((i) => (
              <label key={i.id}>
                {i.caffeineOverridePercent !== undefined
                  ? t(locale, 'calc.override.caffeine', {
                      name: i.name[locale],
                      min: numbers.format(i.caffeineMgPerG!.min / 10),
                      max: numbers.format(i.caffeineMgPerG!.max / 10),
                      allowedMin: numbers.format(i.caffeineOverridePercent.min),
                      allowedMax: numbers.format(i.caffeineOverridePercent.max),
                    })
                  : t(locale, 'calc.override.ratio', {
                      name: i.name[locale],
                      allowedMin: numbers.format(i.extractRatioOverride!.min),
                      allowedMax: numbers.format(i.extractRatioOverride!.max),
                    })}
                <input
                  type="text"
                  inputMode="decimal"
                  value={labelValues[i.id] ?? ''}
                  aria-invalid={isInvalid('overrides') || undefined}
                  aria-describedby={errorId('overrides')}
                  onChange={(e) => setLabelValues((v) => ({ ...v, [i.id]: e.target.value }))}
                />
              </label>
            ))}
          </fieldset>
        </details>
      )}
```

A `<details>` is closed by default. Testing Library still finds the labelled inputs because jsdom does not hide closed `<details>` content. In a real browser the user opens it. If the jsdom behaviour differs in this version, add `open={Object.keys(labelValues).length > 0 || undefined}` and have the tests open it by clicking the summary.

- [ ] **Step 4: Outcome view.** In `CalculatorOutcomeView.tsx`:
  - In the `invalid` branch, add an `e.field === 'overrides' ? t(locale, 'calc.invalid.overrides')` arm before `calc.invalid.other`.
  - In the `ok` branch, right after the `calc.result.for` paragraph:

```tsx
          {r.labelValues.length > 0 && (
            <p className="calc-label-values">
              {t(locale, 'calc.result.labelValues', {
                list: r.labelValues
                  .map((v) =>
                    v.caffeinePercent !== undefined
                      ? t(locale, 'calc.result.labelValue.caffeine', { name: nameOf(v.ingredientId), percent: weight.format(v.caffeinePercent) })
                      : t(locale, 'calc.result.labelValue.ratio', { name: nameOf(v.ingredientId), ratio: weight.format(v.extractRatio!) }),
                  )
                  .join(', '),
              })}
            </p>
          )}
```

  - After the `</dl>`:

```tsx
          {r.fixedActives.map((f) => (
            <p key={f.ingredientId} className="calc-fixed-active">
              {t(locale, 'calc.result.fixedActive', { name: nameOf(f.ingredientId), mg: wholeMg.format(f.mg), rootMg: wholeMg.format(f.rootEquivalentMg) })}
            </p>
          ))}
```

The fixture's ginseng name is `Ženšen`. The tests above rely on it.

- [ ] **Step 5: Verify.** Run `npx vitest run`, `npm run check` (0 errors, 0 hints) and `npm run test:e2e` (5 passed). Then rebuild and run `npm run csp:hashes`. The inline script hashes must be unchanged, because only the island bundle changes; report them if they differ.

- [ ] **Step 6: Commit**

```bash
git add src/components/Calculator src/i18n/ui.ts
git commit -m "feat(calculator-ui): label values from the package and fixed-active lines"
```

---

### Task 8: Docs, e2e and PR

**Files:**
- Modify: `e2e/smoke.spec.ts`, `README.md`, `docs/superpowers/plans/2026-12-06-brainzap-calculator-v2.md` (tick boxes)

- [ ] **Step 1: e2e.** Add a test to `e2e/smoke.spec.ts`:
  1. Open `/michacka` and acknowledge.
  2. Enter 80 kg.
  3. Open "Údaje z obalu (nepovinné)", type `99,7` into the caffeine field, and submit.
  4. Expect "Vaše směs", and expect "Použité údaje z obalu".
  5. Expect a line that starts with `Ženšen pravý (kořen):`. This works because the seed's default base has ginseng.

Run `npm run test:e2e`. Expected: 6 passed.

- [ ] **Step 2: README.** In the calculator paragraph, add one sentence:

```
Uživatel může u čistého kofeinu, zdrojů kofeinu a ženšenu zadat údaj z obalu (obsah kofeinu v %, poměr extraktu); limity platí i pro tyto hodnoty.
```

- [ ] **Step 3: Verify everything.** Run `npm run verify` and `npm run test:e2e`. Run `BRAINZAP_REQUIRE_APPROVED=1 npm run build`: expected exit 1. Check that `git status --short` is empty.

- [ ] **Step 4: Commit.** Do not push. Pushing and the PR need the owner's go-ahead.

```bash
git add e2e/smoke.spec.ts README.md
git commit -m "test(e2e): cover label values; docs: mention overrides"
```

---

## Spec coverage

| Spec item | Task |
|---|---|
| 12.1 ginseng fixed in the default base, same in every mode | 2, 4, 6 |
| 12.1 2000 mg/day dried root cap via servings | 4, 5 |
| 12.1 ginseng takes capsule volume, filler fills the rest | 4 |
| 12.2 caffeine % override, taken as exact, bounded per ingredient | 2, 3, 4, 7 |
| 12.2 ginseng extract ratio, dose in root equivalents | 3, 4, 7 |
| 12.2 result marks label values and states the accuracy sentence | 7 |
| 12.2 caps and dilution on effective values; properties generate overrides | 4, 5 |
| 12.4 new screening question, also on the safety page | 1 |
