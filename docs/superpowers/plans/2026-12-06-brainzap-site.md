# BrainZap Site & Calculator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use px-subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 2023 Markdown-only repo with a static Astro site whose mixing calculator computes a caffeine capsule blend from body weight, never exceeding the EFSA caps.

**Architecture:** Astro static output. All numbers live in `src/data/*.yaml`, validated by a zod schema at build time. The calculation is a pure TypeScript function in `src/lib/calculator/`, guarded by example and property-based tests. A single React island renders the calculator. Prose lives in Astro content collections and never repeats a number. Entries carry `status: draft | approved`; a production build refuses drafts.

**Tech Stack:** Node 22.23.5, npm with exact pins, Astro 7.4.14 + @astrojs/react 7.1.9, React 19.3.1, TypeScript 6.0.3, zod 4.6.7, yaml 2.9.1, Vitest 5.1.2, fast-check 4.11.0, Testing Library, jsdom 31, Playwright 1.65.2, lychee 0.24.2.

**Spec:** `docs/superpowers/specs/2026-12-06-brainzap-rework-design.md`

**Execution (2026-12-06):** subagent-driven, model approach **A (cheapest capable)**. Every task ships its code verbatim and verified, so implementers run on Sonnet; spec and code-quality reviewers run on the most capable model. Tiny, tightly coupled tasks are dispatched together as one unit: 1+2, 6+7, 8+9, 10+11 and 12+13+14.

**This is plan 1 of 3.** Plan 2 (`2026-12-06-brainzap-content.md`) researches and approves the real data and texts. Plan 3 (`2026-12-06-brainzap-infra.md`) provisions Firebase Hosting and deploys. Plan 1 does not depend on either; it ships with draft seed data so the site builds and the production gate is exercised from day one.

---

## Verified before writing (2026-12-06)

Every file in this plan was built and run in a scratch project with the exact versions above. The result: `astro check` 0 errors, 66 Vitest tests passing, 3 Playwright smoke tests passing, and lychee reporting 0 broken internal links. Do not "upgrade" versions while executing; Dependabot handles that afterwards.

Facts an executor would otherwise rediscover the hard way:

| Fact | Consequence |
|---|---|
| `@astrojs/check` 0.9.12 peers on TypeScript `^5 \|\| ^6` | Pin TypeScript **6.0.3**, not 7.x |
| Astro 7 needs Node `>=22.23.4` | `.nvmrc` is `22.23.5` |
| Astro 7 `astro preview` **backgrounds itself** when it detects an AI agent | The Playwright `webServer` command passes `--ignore-lock`, which forces the foreground; without it Playwright reports "Process from config.webServer exited early" |
| Matcha has ~20–35 mg caffeine/g, guarana ~25–60 mg/g | A base that takes 30 % of its caffeine from matcha does not fit in 3 capsules. Realistic bases are ~90 % anhydrous caffeine. The fixture uses 0.9 / 0.05 / 0.05 |
| `import.meta.glob(..., { query: '?raw' })` works in both Astro and Vitest (via `getViteConfig`) | The YAML loader is shared by pages and tests |
| A build with `BRAINZAP_REQUIRE_APPROVED=1` and any draft entry exits with code 1 | This is the production gate Plan 3 relies on |

## Decisions this plan makes inside the spec

Each one is small, and each is called out so the reviewer can veto it:

1. **`status: draft | approved` on every data entry.** The spec says "a number without a source fails the build". Here an *approved* entry without a source fails validation. A *draft* entry may lack sources and builds in dev and preview, while the production build refuses it. This lets the code ship before Plan 2's research.
2. **Module limits are per ingredient** (`ingredients[].ulMgPerDay`), not per module. A B-vitamin module has a different UL for each vitamin. The `nrvPercent` field from the spec sketch is dropped (YAGNI); NRV can be shown on content pages later.
3. **Bases carry a `filler` field**, the ingredient that fills the leftover capsule volume.
4. **Practical ceiling of 3 servings per day** (`MAX_SERVINGS_PER_DAY`). Without it, a 40 kg light dose of 28 mg would allow 14 servings a day, which is technically under 400 mg but absurd. Caffeine and UL limits can only lower it.
5. **Caffeine sources round DOWN to 0.01 g** in the batch list; other ingredients round to nearest. Rounding therefore cannot push a batch over the cap.
6. **No ESLint.** `astro check` with Astro's strict tsconfig is the lint gate, which keeps the tooling small. Add ESLint later only if a real need appears.
7. **Czech URLs** (`/michacka`, `/ingredience`, `/bezpecnost`) because they are user-facing. All identifiers and file names elsewhere are English.

## Deviations made during execution (2026-12-06)

Per-task code reviews hardened the code beyond the verbatim task text below. The repository, not this document, is the source of truth for these files; the task text records the starting point.

- **Schema (Task 3):** `z.strictObject` everywhere; `caffeineMgPerG` only on caffeine sources; no duplicate ingredient within a base or module; `z.httpUrl()` for sources; trimmed non-empty text fields. Zod-free runtime constants (`SCREENING_FLAGS`) live in `src/data/constants.ts`, so zod never reaches the browser bundle.
- **Calculator (Tasks 4–5):** caffeine shares are normalised by their sum; the per-serving maximum is clamped to the target after an assertion that catches real overshoot (relative 1e-12); `maxWholeUnits(limit, perUnit, cap)` replaces `floor(x + EPSILON)`, so daily and UL limits can only err low and never loop; malformed `screening`/`moduleIds` fail closed; the filler line is always present. The barrel exports only what the UI needs.
- **Safety properties (Task 6):** dose caps are asserted exactly, with no tolerance; a non-vacuity guard requires at least 50 % `ok` outcomes; capsule fit is checked against the 0.9 fill factor.
- **Production gate (Task 7):** the gate runs in an Astro integration (`src/integrations/draftGate.ts`, `astro:config:setup` on `build`), not as a side effect of a page importing `load.ts`. `BRAINZAP_REQUIRE_APPROVED` accepts only unset, `''`, `0` or `1`; anything else fails the build. The loader requires exactly the four YAML files and names the file in every parse error.
- **Calculator UI (Task 9):** any form edit clears the result; the result states the weight and mode it was computed for; weight parsing is strict; outcomes are announced once, by moving focus to the outcome heading (no `aria-live`, no `role="alert"`); mode labels are interpolated from `MG_PER_KG` and avoid health-claim wording; the result shows the fill weight per capsule for the weighing check.
- **Site (Tasks 10–11):** `build.inlineStylesheets: 'never'`; `scripts/csp-hashes.mjs` prints the sha256 hashes of Astro's inline island scripts and checks a `firebase.json` CSP against them, so hosting needs no `'unsafe-inline'`; `noindex` while any data is draft; skip link and visible focus ring; content copy revised to remove health claims; remaining UI strings moved to `ui.ts`.
- **E2E and CI (Tasks 12–13):** a CSP spec serves `dist/` under the exact production policy, records `securitypolicyviolation` events and includes a positive control; preview runs on port 4322 and `test:e2e` builds first; CI uploads Playwright artifacts on failure and cancels in-progress runs only for pull requests.
- **Test counts** differ from the plan text: 149 unit tests in 8 files and 5 e2e tests at the end of Plan 1.

## File structure

```
.nvmrc, .npmrc, .gitignore, LICENSE, LICENSE-CONTENT.md, README.md, package.json
astro.config.mjs, tsconfig.json, vitest.config.ts, playwright.config.ts
legacy/                                   # 2023 content, moved verbatim
src/data/schema.ts                        # zod schema, parseDataset, listDrafts, assertNoDrafts
src/data/schema.test.ts
src/data/load.ts                          # YAML → validated Dataset, production gate
src/data/{ingredients,bases,modules,capsules}.yaml
src/data/published.property.test.ts       # safety properties on the real data
src/lib/calculator/types.ts               # input, outcome and result types
src/lib/calculator/constants.ts           # EFSA caps and tuning constants
src/lib/calculator/validate.ts (+ .test.ts)
src/lib/calculator/calculate.ts (+ .test.ts)
src/lib/calculator/safetyProperties.ts    # shared property suite
src/lib/calculator/calculate.property.test.ts
src/lib/calculator/index.ts               # public surface
src/lib/calculator/__fixtures__/dataset.ts
src/i18n/config.ts, src/i18n/ui.ts
src/components/Calculator/{Calculator,CalculatorForm,CalculatorOutcomeView}.tsx (+ Calculator.test.tsx)
src/components/{SiteHeader,SiteFooter,SourceList}.astro
src/layouts/BaseLayout.astro
src/styles/global.css
src/content.config.ts
src/content/ingredients/*.md, src/content/pages/*.md   (src/content/modules/ starts empty)
src/pages/index.astro, michacka.astro, [page].astro, ingredience/index.astro, ingredience/[slug].astro, moduly/index.astro
public/favicon.svg
e2e/smoke.spec.ts
.github/workflows/ci.yml, .github/dependabot.yml
```

All commands run from the repo root `~/work/_ceskytunak/brainzap`. Work on a feature branch (`feature/site-calculator`) off `main`, after the spec branch `docs/rework-design` has merged. Commits end with the attribution line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; it is omitted from the commands below for brevity. Before the first commit, confirm `git config user.email` prints `ceskytunak@gmail.com`.

---

### Task 1: Move legacy content aside and add repo hygiene

**Files:**
- Move: `README.md`, `DDD.md`, `ingredients.md`, `recipes.md`, `ingredients/`, `recipes/` → `legacy/`
- Create: `.nvmrc`, `.npmrc`, `.gitignore`, `LICENSE`, `LICENSE-CONTENT.md`
- Keep: `.github/FUNDING.yml` (unchanged)

- [ ] **Step 1: Move the 2023 content verbatim**

```bash
mkdir -p legacy
git mv README.md DDD.md ingredients.md recipes.md ingredients recipes legacy/
```

- [ ] **Step 2: Create `.nvmrc`**

```text
22.23.5
```

- [ ] **Step 3: Create `.npmrc`.** `save-exact` keeps future `npm install` pins exact, and `engine-strict` refuses the wrong Node.

```text
save-exact=true
engine-strict=true
```

- [ ] **Step 4: Create `.gitignore`**

```text
# build output
dist/
.astro/

# dependencies
node_modules/

# test output
test-results/
playwright-report/

# logs
npm-debug.log*

# environment
.env
.env.*
.envrc

# firebase
.firebase/
firebase-debug.log

# editor / os
.vscode/
.idea/
.DS_Store

# terraform
**/.terraform/*
*.tfstate
*.tfstate.*
*.tfplan
crash.log
override.tf
override.tf.json
*_override.tf
*_override.tf.json

# secrets: defence in depth. Comments sit on their own lines because
# .gitignore has no trailing-comment syntax.
*.pem
*.key
*.p12
*-key.json
*-credentials.json
service-account*.json

# may carry secrets
*.tfvars
*.tfvars.json
!example.tfvars
```

- [ ] **Step 5: Create `LICENSE`**

```text
MIT License

Copyright (c) 2023-2026 Jakub Kříž

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- [ ] **Step 6: Create `LICENSE-CONTENT.md`**

```markdown
# Content licence

The code in this repository is licensed under the MIT License (see `LICENSE`).

Everything under `src/content/`, `src/data/` and `docs/research/` (texts and
data) is licensed under the Creative Commons Attribution-ShareAlike 4.0
International licence (CC BY-SA 4.0):
https://creativecommons.org/licenses/by-sa/4.0/

Attribution: "BrainZap! (https://github.com/ceskytunak/brainzap)".
```

- [ ] **Step 7: Verify**

Run: `ls; ls legacy`
Expected: the root contains `LICENSE LICENSE-CONTENT.md docs legacy`. `legacy` contains `DDD.md README.md ingredients ingredients.md recipes recipes.md`.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: move 2023 content to legacy/ and add repo hygiene"
```

---

### Task 2: Scaffold Astro, React, Vitest

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `src/pages/index.astro` (temporary, replaced in Task 11)

- [ ] **Step 1: Create `package.json`.** The `playwright.config.ts` referenced by `test:e2e` arrives in Task 12.

```json
{
  "name": "brainzap",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "description": "BrainZap! open-source caffeine capsule recipes and a dose-capped mixing calculator",
  "license": "MIT",
  "engines": {
    "node": ">=22.23.4"
  },
  "scripts": {
    "dev": "astro dev",
    "build": "astro build",
    "preview": "astro preview",
    "check": "astro check",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "verify": "npm run check && npm test && npm run build"
  },
  "dependencies": {
    "@astrojs/react": "7.1.9",
    "astro": "7.4.14",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "yaml": "2.9.1",
    "zod": "4.6.7"
  },
  "devDependencies": {
    "@astrojs/check": "0.9.12",
    "@playwright/test": "1.65.2",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.14",
    "@types/node": "22.20.7",
    "@types/react": "19.3.3",
    "@types/react-dom": "19.3.0",
    "fast-check": "4.11.0",
    "jsdom": "31.0.1",
    "typescript": "6.0.3",
    "vitest": "5.1.2"
  }
}
```

- [ ] **Step 2: Create `astro.config.mjs`**

```js
// @ts-check
import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

// Static output only: every route is prerendered and served as a flat file by
// Firebase Hosting. The domain is temporary, so it lives here and nowhere else.
export default defineConfig({
  site: process.env.BRAINZAP_SITE_URL ?? 'https://brainzap.cybrainia.cz',
  output: 'static',
  trailingSlash: 'never',
  integrations: [react()],
  i18n: {
    defaultLocale: 'cs',
    locales: ['cs'],
    routing: { prefixDefaultLocale: false },
  },
  build: { format: 'directory' },
  devToolbar: { enabled: false },
});
```

- [ ] **Step 3: Create `tsconfig.json`**

```json
{ "extends": "astro/tsconfigs/strict", "include": [".astro/types.d.ts", "**/*"], "exclude": ["dist"], "compilerOptions": { "jsx": "react-jsx", "jsxImportSource": "react" } }
```

- [ ] **Step 4: Create `vitest.config.ts`**

```ts
/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// getViteConfig gives tests the same module resolution as the Astro build
// (import.meta.glob, ?raw imports). e2e/ belongs to Playwright, not Vitest.
export default getViteConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
```

- [ ] **Step 5: Create a temporary `src/pages/index.astro` so the build has a page**

```astro
---
---
<html lang="cs"><body><h1>BrainZap!</h1></body></html>
```

- [ ] **Step 6: Install and build**

Run: `npm install && npm run build`
Expected: `package-lock.json` is created and the output ends with `[build] 1 page(s) built` and `Complete!`.

- [ ] **Step 7: Type-check**

Run: `npm run check`
Expected: `- 0 errors`

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json astro.config.mjs tsconfig.json vitest.config.ts src/pages/index.astro
git commit -m "chore: scaffold Astro static site with React and Vitest"
```

---

### Task 3: Data schema

**Files:**
- Create: `src/lib/calculator/__fixtures__/dataset.ts`, `src/data/schema.test.ts`, `src/data/schema.ts`

- [ ] **Step 1: Create the test fixture.** It imports types from `schema.ts`, so it compiles only after Step 4; that is expected.

```ts
import type { Dataset, Source } from '../../../data/schema';

/**
 * Test-only dataset. The numbers are plausible but deliberately NOT the
 * published ones: tests must not change when the real data is re-researched.
 */
const fixtureSource: Source = {
  title: 'Test fixture',
  url: 'https://example.org/fixture',
  publisher: 'other',
  accessed: '2026-12-06',
};
const approved = { status: 'approved' as const, sources: [fixtureSource] };

export const fixtureDataset: Dataset = {
  ingredients: [
    { id: 'caffeine_anhydrous', name: { cs: 'Kofein bezvodý' }, role: 'caffeine_source', caffeineMgPerG: { min: 985, max: 1015 }, bulkDensityGPerMl: 0.4, ...approved },
    { id: 'matcha', name: { cs: 'Matcha' }, role: 'caffeine_source', caffeineMgPerG: { min: 20, max: 35 }, bulkDensityGPerMl: 0.35, ...approved },
    { id: 'guarana', name: { cs: 'Guarana' }, role: 'caffeine_source', caffeineMgPerG: { min: 25, max: 60 }, bulkDensityGPerMl: 0.5, ...approved },
    { id: 'beetroot', name: { cs: 'Červená řepa' }, role: 'filler', bulkDensityGPerMl: 0.55, ...approved },
    { id: 'vitamin_b6', name: { cs: 'Vitamin B6' }, role: 'module_active', bulkDensityGPerMl: 0.6, ...approved },
    { id: 'panax_ginseng', name: { cs: 'Ženšen' }, role: 'module_active', bulkDensityGPerMl: 0.45, ...approved },
  ],
  bases: [
    {
      id: 'easy',
      name: { cs: 'Easy' },
      filler: 'beetroot',
      caffeineShare: [
        { ingredient: 'caffeine_anhydrous', share: 0.9 },
        { ingredient: 'matcha', share: 0.05 },
        { ingredient: 'guarana', share: 0.05 },
      ],
      ...approved,
    },
  ],
  modules: [
    { id: 'b_vitamins', name: { cs: 'B-vitaminy' }, ingredients: [{ ingredient: 'vitamin_b6', mgPerServing: 1.4, ulMgPerDay: 12 }], contraindications: [], ...approved },
    { id: 'ginseng', name: { cs: 'Ženšen' }, ingredients: [{ ingredient: 'panax_ginseng', mgPerServing: 200 }], contraindications: ['medication'], ...approved },
  ],
  capsules: [
    { id: '0', volumeMl: 0.68, ...approved },
    { id: '00', volumeMl: 0.95, ...approved },
  ],
};
```

- [ ] **Step 2: Write the failing schema tests**

```ts
import { describe, expect, test } from 'vitest';
import { fixtureDataset } from '../lib/calculator/__fixtures__/dataset';
import { assertNoDrafts, listDrafts, parseDataset } from './schema';

const clone = () => structuredClone(fixtureDataset);

describe('parseDataset', () => {
  test('accepts the fixture', () => expect(() => parseDataset(fixtureDataset)).not.toThrow());

  test('rejects an approved entry without sources', () => {
    const data = clone();
    data.ingredients[0]!.sources = [];
    expect(() => parseDataset(data)).toThrow(/approved entries need at least one source/);
  });

  test('accepts a draft entry without sources', () => {
    const data = clone();
    data.ingredients[0]!.status = 'draft';
    data.ingredients[0]!.sources = [];
    expect(() => parseDataset(data)).not.toThrow();
  });

  test('rejects caffeine shares that do not sum to 1', () => {
    const data = clone();
    data.bases[0]!.caffeineShare[0]!.share = 0.8;
    expect(() => parseDataset(data)).toThrow(/shares sum to/);
  });

  test('rejects a reference to an unknown ingredient', () => {
    const data = clone();
    data.modules[0]!.ingredients[0]!.ingredient = 'unicorn_dust';
    expect(() => parseDataset(data)).toThrow(/unknown ingredient "unicorn_dust"/);
  });

  test('rejects an ingredient used in the wrong role', () => {
    const data = clone();
    data.bases[0]!.filler = 'matcha';
    expect(() => parseDataset(data)).toThrow(/has role caffeine_source, expected filler/);
  });

  test('rejects min > max caffeine content', () => {
    const data = clone();
    data.ingredients[1]!.caffeineMgPerG = { min: 40, max: 35 };
    expect(() => parseDataset(data)).toThrow(/min must be <= max/);
  });

  test('rejects a caffeine source without caffeine content', () => {
    const data = clone();
    delete data.ingredients[1]!.caffeineMgPerG;
    expect(() => parseDataset(data)).toThrow(/caffeine sources need caffeineMgPerG/);
  });

  test('rejects duplicate ids', () => {
    const data = clone();
    data.capsules.push(structuredClone(data.capsules[0]!));
    expect(() => parseDataset(data)).toThrow(/duplicate id "0"/);
  });
});

describe('drafts', () => {
  test('an approved dataset passes the production gate', () => {
    expect(listDrafts(fixtureDataset)).toEqual([]);
    expect(() => assertNoDrafts(fixtureDataset)).not.toThrow();
  });
  test('a single draft blocks the production gate', () => {
    const data = clone();
    data.modules[1]!.status = 'draft';
    expect(() => assertNoDrafts(data)).toThrow('Production build refused: unapproved data entries: module:ginseng');
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npx vitest run src/data/schema.test.ts`
Expected: FAIL. `Failed to resolve import "./schema"` (or similar module-not-found).

- [ ] **Step 4: Implement the schema**

```ts
import { z } from 'zod';

/**
 * Schema for everything the calculator and the ingredient pages read from
 * src/data/*.yaml. Validation runs at build time, so a malformed number never
 * reaches a page or a dose.
 */

export const SCREENING_FLAGS = [
  'pregnancy_or_breastfeeding',
  'under_18',
  'heart_or_blood_pressure',
  'medication',
] as const;
export const screeningFlagSchema = z.enum(SCREENING_FLAGS);
export type ScreeningFlag = z.infer<typeof screeningFlagSchema>;

const idSchema = z.string().regex(/^[a-z0-9_]+$/, 'ids are lower_snake_case');

const localizedTextSchema = z.object({
  cs: z.string().min(1),
  en: z.string().min(1).optional(),
});

export const sourceSchema = z.object({
  title: z.string().min(1),
  url: z.url(),
  publisher: z.enum(['EFSA', 'EU', 'EMA', 'PubMed', 'CZ', 'other']),
  accessed: z.iso.date(),
});
export type Source = z.infer<typeof sourceSchema>;

/**
 * draft = not yet verified against sources. Allowed in development and in
 * preview channels; the production build refuses to start with any draft
 * (see assertNoDrafts).
 */
const statusSchema = z.enum(['draft', 'approved']);

const provenance = {
  status: statusSchema,
  sources: z.array(sourceSchema),
};

/** An approved entry without a source is exactly what the spec forbids. */
function requireSourcesWhenApproved(
  entry: { status: 'draft' | 'approved'; sources: Source[] },
  ctx: z.RefinementCtx,
): void {
  if (entry.status === 'approved' && entry.sources.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['sources'], message: 'approved entries need at least one source' });
  }
}

export const ingredientSchema = z
  .object({
    id: idSchema,
    name: localizedTextSchema,
    role: z.enum(['caffeine_source', 'filler', 'module_active']),
    caffeineMgPerG: z
      .object({ min: z.number().nonnegative(), max: z.number().positive() })
      .refine((r) => r.min <= r.max, 'caffeineMgPerG.min must be <= max')
      .optional(),
    bulkDensityGPerMl: z.number().positive(),
    ...provenance,
  })
  .superRefine((ingredient, ctx) => {
    requireSourcesWhenApproved(ingredient, ctx);
    if (ingredient.role === 'caffeine_source' && ingredient.caffeineMgPerG === undefined) {
      ctx.addIssue({ code: 'custom', path: ['caffeineMgPerG'], message: 'caffeine sources need caffeineMgPerG' });
    }
  });
export type Ingredient = z.infer<typeof ingredientSchema>;

export const baseSchema = z
  .object({
    id: idSchema,
    name: localizedTextSchema,
    /** Ingredient that fills the capsule volume left after the actives. */
    filler: idSchema,
    caffeineShare: z
      .array(z.object({ ingredient: idSchema, share: z.number().positive().max(1) }))
      .min(1),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type Base = z.infer<typeof baseSchema>;

export const moduleSchema = z
  .object({
    id: idSchema,
    name: localizedTextSchema,
    ingredients: z
      .array(
        z.object({
          ingredient: idSchema,
          mgPerServing: z.number().positive(),
          /** EFSA tolerable upper intake level for this ingredient, if one exists. */
          ulMgPerDay: z.number().positive().optional(),
        }),
      )
      .min(1),
    contraindications: z.array(screeningFlagSchema),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type Module = z.infer<typeof moduleSchema>;

export const capsuleSchema = z
  .object({
    id: z.enum(['0', '00']),
    volumeMl: z.number().positive(),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type Capsule = z.infer<typeof capsuleSchema>;

const SHARE_SUM_TOLERANCE = 1e-9;

export const datasetSchema = z
  .object({
    ingredients: z.array(ingredientSchema),
    bases: z.array(baseSchema),
    modules: z.array(moduleSchema),
    capsules: z.array(capsuleSchema),
  })
  .superRefine((data, ctx) => {
    for (const key of ['ingredients', 'bases', 'modules', 'capsules'] as const) {
      const seen = new Set<string>();
      data[key].forEach((entry, index) => {
        if (seen.has(entry.id)) {
          ctx.addIssue({ code: 'custom', path: [key, index, 'id'], message: `duplicate id "${entry.id}"` });
        }
        seen.add(entry.id);
      });
    }

    const roleOf = new Map(data.ingredients.map((i) => [i.id, i.role]));
    const expectRole = (id: string, role: Ingredient['role'], path: (string | number)[]) => {
      const actual = roleOf.get(id);
      if (actual === undefined) {
        ctx.addIssue({ code: 'custom', path, message: `unknown ingredient "${id}"` });
      } else if (actual !== role) {
        ctx.addIssue({ code: 'custom', path, message: `"${id}" has role ${actual}, expected ${role}` });
      }
    };

    data.bases.forEach((base, b) => {
      expectRole(base.filler, 'filler', ['bases', b, 'filler']);
      base.caffeineShare.forEach((entry, s) =>
        expectRole(entry.ingredient, 'caffeine_source', ['bases', b, 'caffeineShare', s, 'ingredient']),
      );
      const sum = base.caffeineShare.reduce((total, entry) => total + entry.share, 0);
      if (Math.abs(sum - 1) > SHARE_SUM_TOLERANCE) {
        ctx.addIssue({ code: 'custom', path: ['bases', b, 'caffeineShare'], message: `shares sum to ${sum}, expected 1` });
      }
    });

    data.modules.forEach((module, m) =>
      module.ingredients.forEach((entry, e) =>
        expectRole(entry.ingredient, 'module_active', ['modules', m, 'ingredients', e, 'ingredient']),
      ),
    );
  });
export type Dataset = z.infer<typeof datasetSchema>;

export function parseDataset(raw: unknown): Dataset {
  const result = datasetSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid BrainZap dataset:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export function listDrafts(data: Dataset): string[] {
  return [
    ...data.ingredients.filter((e) => e.status === 'draft').map((e) => `ingredient:${e.id}`),
    ...data.bases.filter((e) => e.status === 'draft').map((e) => `base:${e.id}`),
    ...data.modules.filter((e) => e.status === 'draft').map((e) => `module:${e.id}`),
    ...data.capsules.filter((e) => e.status === 'draft').map((e) => `capsule:${e.id}`),
  ];
}

export function assertNoDrafts(data: Dataset): void {
  const drafts = listDrafts(data);
  if (drafts.length > 0) {
    throw new Error(`Production build refused: unapproved data entries: ${drafts.join(', ')}`);
  }
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/data/schema.test.ts`
Expected: PASS. 11 tests.

- [ ] **Step 6: Commit**

```bash
git add src/data/schema.ts src/data/schema.test.ts src/lib/calculator/__fixtures__/dataset.ts
git commit -m "feat(data): add validated dataset schema with draft/approved provenance"
```

---

### Task 4: Calculator types, constants and input validation

**Files:**
- Create: `src/lib/calculator/types.ts`, `src/lib/calculator/constants.ts`, `src/lib/calculator/validate.test.ts`, `src/lib/calculator/validate.ts`

- [ ] **Step 1: Create the types**

```ts
import type { ScreeningFlag } from '../../data/schema';

export type Mode = 'light' | 'balanced' | 'max';
export type Tolerance = 'low' | 'normal';
export type CapsuleSizeId = '0' | '00';

export interface CalculatorInput {
  weightKg: number;
  mode: Mode;
  tolerance: Tolerance;
  /** Flags the user ticked in the safety screen. Any flag blocks the calculation. */
  screening: ScreeningFlag[];
  baseId: string;
  moduleIds: string[];
  capsuleSize: CapsuleSizeId;
  batchServings: number;
}

export type InputField = keyof CalculatorInput;

export interface InputError {
  field: InputField;
  code: 'out_of_range' | 'not_integer' | 'unknown_id' | 'duplicate';
}

export interface IngredientAmount {
  ingredientId: string;
  mg: number;
}

export interface BatchLine {
  ingredientId: string;
  grams: number;
}

export type Warning = 'max_mode' | 'geometric_dilution' | 'daily_limit_low';

export interface CalculatorResult {
  caffeineTargetMg: number;
  /** Real caffeine per serving: depends on where in its range each source falls. */
  caffeinePerServingMg: { min: number; max: number };
  capsulesPerServing: number;
  perServing: IngredientAmount[];
  perCapsule: IngredientAmount[];
  batch: BatchLine[];
  batchCapsules: number;
  maxServingsPerDay: number;
  warnings: Warning[];
}

export type CalculatorOutcome =
  | { kind: 'blocked'; flags: ScreeningFlag[] }
  | { kind: 'invalid'; errors: InputError[] }
  | { kind: 'unfeasible'; reason: 'too_many_capsules'; capsulesNeeded: number }
  | { kind: 'unfeasible'; reason: 'daily_limit_below_one' }
  | { kind: 'ok'; result: CalculatorResult };
```

- [ ] **Step 2: Create the constants.** The EFSA citation in the header comment is the source for the three caps; keep it.

```ts
import type { Mode, Tolerance } from './types';

/*
 * Caffeine limits: EFSA NDA Panel (2015), Scientific Opinion on the safety of
 * caffeine. EFSA Journal 13(5):4102. https://doi.org/10.2903/j.efsa.2015.4102
 * Single doses up to 200 mg (about 3 mg/kg for a 70 kg adult) and habitual
 * intake up to 400 mg/day raise no safety concerns for healthy adults.
 * These are hard caps: nothing in this module may produce more.
 */
export const SINGLE_DOSE_CAP_MG = 200;
export const DAILY_CAP_MG = 400;
export const MAX_MG_PER_KG = 3;

export const MG_PER_KG: Record<Mode, number> = { light: 1.0, balanced: 1.75, max: MAX_MG_PER_KG };

/** Tolerance only ever lowers the dose. */
export const TOLERANCE_FACTOR: Record<Tolerance, number> = { low: 0.7, normal: 1.0 };

/** Share of a capsule's volume that home filling realistically reaches. */
export const FILL_FACTOR = 0.9;
export const MAX_CAPSULES_PER_SERVING = 3;
/** A practical ceiling; the caffeine and UL limits can only lower it. */
export const MAX_SERVINGS_PER_DAY = 3;

export const WEIGHT_KG = { min: 40, max: 150 } as const;
export const BATCH_SERVINGS = { min: 10, max: 200 } as const;

/** Sources this concentrated must be pre-diluted before mixing (spec 6.2). */
export const HIGH_POTENCY_MG_PER_G = 500;

/** Absorbs floating-point noise in floor/ceil on exact boundaries. */
export const EPSILON = 1e-9;
```

- [ ] **Step 3: Write the failing validation tests**

```ts
import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import type { CalculatorInput } from './types';
import { validateInput } from './validate';

const valid: CalculatorInput = {
  weightKg: 80,
  mode: 'balanced',
  tolerance: 'normal',
  screening: [],
  baseId: 'easy',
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
  test('duplicate modules are rejected', () =>
    expect(errorsFor({ moduleIds: ['ginseng', 'ginseng'] })).toEqual([{ field: 'moduleIds', code: 'duplicate' }]),
  );
});
```

- [ ] **Step 4: Run the tests to verify they fail**

Run: `npx vitest run src/lib/calculator/validate.test.ts`
Expected: FAIL. `Failed to resolve import "./validate"`.

- [ ] **Step 5: Implement validation.** `Object.hasOwn` rather than `in` matters here: the test `mode: 'toString'` would pass an `in` check.

```ts
import type { Dataset } from '../../data/schema';
import { BATCH_SERVINGS, MG_PER_KG, TOLERANCE_FACTOR, WEIGHT_KG } from './constants';
import type { CalculatorInput, InputError } from './types';

export function validateInput(input: CalculatorInput, data: Dataset): InputError[] {
  const errors: InputError[] = [];

  if (!Number.isFinite(input.weightKg) || input.weightKg < WEIGHT_KG.min || input.weightKg > WEIGHT_KG.max) {
    errors.push({ field: 'weightKg', code: 'out_of_range' });
  }

  if (!Number.isInteger(input.batchServings)) {
    errors.push({ field: 'batchServings', code: 'not_integer' });
  } else if (input.batchServings < BATCH_SERVINGS.min || input.batchServings > BATCH_SERVINGS.max) {
    errors.push({ field: 'batchServings', code: 'out_of_range' });
  }

  if (!Object.hasOwn(MG_PER_KG, input.mode)) errors.push({ field: 'mode', code: 'unknown_id' });
  if (!Object.hasOwn(TOLERANCE_FACTOR, input.tolerance)) errors.push({ field: 'tolerance', code: 'unknown_id' });
  if (!data.bases.some((b) => b.id === input.baseId)) errors.push({ field: 'baseId', code: 'unknown_id' });
  if (!data.capsules.some((c) => c.id === input.capsuleSize)) errors.push({ field: 'capsuleSize', code: 'unknown_id' });

  if (input.moduleIds.some((id) => !data.modules.some((m) => m.id === id))) {
    errors.push({ field: 'moduleIds', code: 'unknown_id' });
  } else if (new Set(input.moduleIds).size !== input.moduleIds.length) {
    errors.push({ field: 'moduleIds', code: 'duplicate' });
  }

  return errors;
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx vitest run src/lib/calculator/validate.test.ts`
Expected: PASS. 16 tests.

- [ ] **Step 7: Commit**

```bash
git add src/lib/calculator/types.ts src/lib/calculator/constants.ts src/lib/calculator/validate.ts src/lib/calculator/validate.test.ts
git commit -m "feat(calculator): add input types, EFSA caps and input validation"
```

---

### Task 5: The calculation

**Files:**
- Create: `src/lib/calculator/calculate.test.ts`, `src/lib/calculator/calculate.ts`, `src/lib/calculator/index.ts`

The expected numbers in the tests were computed by hand from the fixture with an independent script, **not** read back from the implementation. For example, at 80 kg balanced the target is 1.75 × 80 = 140 mg. Anhydrous caffeine is then 140 × 0.9 / 1015 g = 124.14 mg, and the caffeine minimum is the sum over sources of grams × content.min = 129.19 mg.

- [ ] **Step 1: Write the failing example tests**

```ts
import { describe, expect, test } from 'vitest';
import { fixtureDataset } from './__fixtures__/dataset';
import { calculate } from './calculate';
import type { CalculatorInput, CalculatorResult } from './types';

const baseInput: CalculatorInput = {
  weightKg: 80,
  mode: 'balanced',
  tolerance: 'normal',
  screening: [],
  baseId: 'easy',
  moduleIds: [],
  capsuleSize: '00',
  batchServings: 100,
};

function ok(input: Partial<CalculatorInput>): CalculatorResult {
  const outcome = calculate({ ...baseInput, ...input }, fixtureDataset);
  if (outcome.kind !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(outcome)}`);
  return outcome.result;
}

const mgOf = (r: CalculatorResult, id: string) => r.perServing.find((a) => a.ingredientId === id)?.mg;

describe('calculate: worked example (80 kg, balanced, normal tolerance, 00, no modules)', () => {
  // Expected values computed by hand from the fixture data, not from this code:
  // target 1.75 × 80 = 140 mg; anhydrous 140 × 0.9 / 1015 g; matcha 140 × 0.05 / 35 g; guarana 140 × 0.05 / 60 g.
  const r = ok({});

  test('caffeine target', () => expect(r.caffeineTargetMg).toBeCloseTo(140, 9));
  test('masses per serving', () => {
    expect(mgOf(r, 'caffeine_anhydrous')).toBeCloseTo(124.1379, 3);
    expect(mgOf(r, 'matcha')).toBeCloseTo(200, 6);
    expect(mgOf(r, 'guarana')).toBeCloseTo(116.6667, 3);
  });
  test('caffeine range uses the lower content bound for min and hits the target at max', () => {
    expect(r.caffeinePerServingMg.max).toBeCloseTo(140, 9);
    expect(r.caffeinePerServingMg.min).toBeCloseTo(129.1925, 3);
  });
  test('two 00 capsules, the rest filled with beetroot', () => {
    expect(r.capsulesPerServing).toBe(2);
    expect(mgOf(r, 'beetroot')).toBeCloseTo(327.1913, 3);
    expect(r.perCapsule.find((a) => a.ingredientId === 'matcha')?.mg).toBeCloseTo(100, 6);
  });
  test('batch of 100 servings, caffeine rounded down to 0.01 g', () => {
    expect(r.batchCapsules).toBe(200);
    expect(r.batch.find((b) => b.ingredientId === 'caffeine_anhydrous')?.grams).toBe(12.41);
    expect(r.batch.find((b) => b.ingredientId === 'matcha')?.grams).toBe(20);
  });
  test('daily limit is the practical ceiling of 3 (400 / 140 = 2.86 → 2)', () => {
    expect(r.maxServingsPerDay).toBe(2);
  });
  test('only the dilution warning', () => expect(r.warnings).toEqual(['geometric_dilution']));
});

describe('calculate: caps and modes', () => {
  test('max mode at 120 kg is capped at 200 mg and warns', () => {
    const r = ok({ weightKg: 120, mode: 'max' });
    expect(r.caffeineTargetMg).toBe(200);
    expect(r.warnings).toContain('max_mode');
    expect(r.maxServingsPerDay).toBe(2);
  });
  test('max mode at 55 kg is 3 mg/kg = 165 mg', () => expect(ok({ weightKg: 55, mode: 'max' }).caffeineTargetMg).toBeCloseTo(165, 9));
  test('light mode at 55 kg with low tolerance = 38.5 mg', () =>
    expect(ok({ weightKg: 55, mode: 'light', tolerance: 'low' }).caffeineTargetMg).toBeCloseTo(38.5, 9));
  test('light mode carries more filler per capsule than max mode (55 kg, 00)', () => {
    // light: 38.5 mg → actives 0.31 ml → 1 capsule; max: 165 mg → actives 1.31 ml → 2 capsules.
    const light = ok({ weightKg: 55, mode: 'light', tolerance: 'low' });
    const max = ok({ weightKg: 55, mode: 'max' });
    expect(light.capsulesPerServing).toBe(1);
    expect(max.capsulesPerServing).toBe(2);
    const fillerPerCapsule = (r: CalculatorResult) => r.perCapsule.find((a) => a.ingredientId === 'beetroot')?.mg ?? 0;
    expect(fillerPerCapsule(light)).toBeGreaterThan(fillerPerCapsule(max));
  });
});

describe('calculate: modules', () => {
  test('module ingredients are added at their fixed dose', () => {
    expect(mgOf(ok({ moduleIds: ['b_vitamins'] }), 'vitamin_b6')).toBe(1.4);
  });
  test('ginseng with max at 80 kg fits three 00 capsules', () => {
    expect(ok({ mode: 'max', moduleIds: ['ginseng'] }).capsulesPerServing).toBe(3);
  });
  test('ginseng with max at 80 kg does not fit 0 capsules', () => {
    expect(calculate({ ...baseInput, mode: 'max', moduleIds: ['ginseng'], capsuleSize: '0' }, fixtureDataset)).toEqual({
      kind: 'unfeasible',
      reason: 'too_many_capsules',
      capsulesNeeded: 4,
    });
  });
  test('a module UL lowers the daily limit', () => {
    const data = structuredClone(fixtureDataset);
    data.modules[0]!.ingredients[0]!.ulMgPerDay = 1.4;
    const outcome = calculate({ ...baseInput, moduleIds: ['b_vitamins'] }, data);
    expect(outcome.kind === 'ok' && outcome.result.maxServingsPerDay).toBe(1);
    expect(outcome.kind === 'ok' && outcome.result.warnings).toContain('daily_limit_low');
  });
  test('a module dose above its UL makes the blend unfeasible', () => {
    const data = structuredClone(fixtureDataset);
    data.modules[0]!.ingredients[0]!.ulMgPerDay = 1;
    expect(calculate({ ...baseInput, moduleIds: ['b_vitamins'] }, data)).toEqual({ kind: 'unfeasible', reason: 'daily_limit_below_one' });
  });
});

describe('calculate: safety screen and validation', () => {
  test('any screening flag blocks, even with otherwise invalid input', () => {
    expect(calculate({ ...baseInput, weightKg: Number.NaN, screening: ['under_18'] }, fixtureDataset)).toEqual({
      kind: 'blocked',
      flags: ['under_18'],
    });
  });
  test('invalid input is reported, not computed', () => {
    const outcome = calculate({ ...baseInput, weightKg: 39.9 }, fixtureDataset);
    expect(outcome).toEqual({ kind: 'invalid', errors: [{ field: 'weightKg', code: 'out_of_range' }] });
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/calculator/calculate.test.ts`
Expected: FAIL. `Failed to resolve import "./calculate"`.

- [ ] **Step 3: Implement `calculate`.** The numbered comments map to spec section 5.1.

```ts
import type { Dataset, Ingredient } from '../../data/schema';
import {
  DAILY_CAP_MG,
  EPSILON,
  FILL_FACTOR,
  HIGH_POTENCY_MG_PER_G,
  MAX_CAPSULES_PER_SERVING,
  MAX_SERVINGS_PER_DAY,
  MG_PER_KG,
  SINGLE_DOSE_CAP_MG,
  TOLERANCE_FACTOR,
} from './constants';
import type { BatchLine, CalculatorInput, CalculatorOutcome, IngredientAmount, Warning } from './types';
import { validateInput } from './validate';

function byId<T extends { id: string }>(items: T[], id: string): T {
  const found = items.find((item) => item.id === id);
  // validateInput and the dataset schema both guarantee this; reaching it is a bug.
  if (found === undefined) throw new Error(`Unknown id "${id}"`);
  return found;
}

function caffeineRange(ingredient: Ingredient): { min: number; max: number } {
  if (ingredient.caffeineMgPerG === undefined) throw new Error(`"${ingredient.id}" has no caffeine content`);
  return ingredient.caffeineMgPerG;
}

const floorTo2 = (value: number) => Math.floor(value * 100) / 100;
const roundTo2 = (value: number) => Math.round(value * 100) / 100;

export function calculate(input: CalculatorInput, data: Dataset): CalculatorOutcome {
  // 1. Safety screen comes first, before anything else is even validated.
  if (input.screening.length > 0) return { kind: 'blocked', flags: [...input.screening] };

  // 2. Never compute on invalid input.
  const errors = validateInput(input, data);
  if (errors.length > 0) return { kind: 'invalid', errors };

  const base = byId(data.bases, input.baseId);
  const capsule = byId(data.capsules, input.capsuleSize);
  const modules = input.moduleIds.map((id) => byId(data.modules, id));
  const ingredient = (id: string) => byId(data.ingredients, id);

  // 3. Caffeine target, hard-capped.
  const caffeineTargetMg = Math.min(
    MG_PER_KG[input.mode] * input.weightKg * TOLERANCE_FACTOR[input.tolerance],
    SINGLE_DOSE_CAP_MG,
  );

  const perServingMg = new Map<string, number>();
  const add = (id: string, mg: number) => perServingMg.set(id, (perServingMg.get(id) ?? 0) + mg);

  // 4. Split caffeine across sources using the UPPER bound of each source's
  //    content: real caffeine can then only fall below the target, never above.
  let caffeineMin = 0;
  let caffeineMax = 0;
  for (const { ingredient: id, share } of base.caffeineShare) {
    const range = caffeineRange(ingredient(id));
    const grams = (caffeineTargetMg * share) / range.max;
    add(id, grams * 1000);
    caffeineMin += grams * range.min;
    caffeineMax += grams * range.max;
  }

  // 5. Modules at fixed doses.
  for (const module of modules) {
    for (const entry of module.ingredients) add(entry.ingredient, entry.mgPerServing);
  }

  // 6. Capsules, then filler so every capsule is equally full.
  let activeVolumeMl = 0;
  for (const [id, mg] of perServingMg) activeVolumeMl += mg / 1000 / ingredient(id).bulkDensityGPerMl;

  const capacityMl = capsule.volumeMl * FILL_FACTOR;
  const capsulesPerServing = Math.max(1, Math.ceil(activeVolumeMl / capacityMl - EPSILON));
  if (capsulesPerServing > MAX_CAPSULES_PER_SERVING) {
    return { kind: 'unfeasible', reason: 'too_many_capsules', capsulesNeeded: capsulesPerServing };
  }

  const filler = ingredient(base.filler);
  const fillerVolumeMl = capsulesPerServing * capacityMl - activeVolumeMl;
  if (fillerVolumeMl > EPSILON) add(filler.id, fillerVolumeMl * filler.bulkDensityGPerMl * 1000);

  // 7. Daily limit: caffeine cap, every module UL, and the practical ceiling.
  let maxServingsPerDay = Math.min(MAX_SERVINGS_PER_DAY, Math.floor(DAILY_CAP_MG / caffeineMax + EPSILON));
  for (const module of modules) {
    for (const entry of module.ingredients) {
      if (entry.ulMgPerDay !== undefined) {
        maxServingsPerDay = Math.min(maxServingsPerDay, Math.floor(entry.ulMgPerDay / entry.mgPerServing + EPSILON));
      }
    }
  }
  if (maxServingsPerDay < 1) return { kind: 'unfeasible', reason: 'daily_limit_below_one' };

  // 8. Output.
  const perServing: IngredientAmount[] = [...perServingMg].map(([ingredientId, mg]) => ({ ingredientId, mg }));
  const perCapsule = perServing.map(({ ingredientId, mg }) => ({ ingredientId, mg: mg / capsulesPerServing }));
  const batch: BatchLine[] = perServing.map(({ ingredientId, mg }) => {
    const grams = (mg * input.batchServings) / 1000;
    // Caffeine sources round DOWN so rounding can never push a batch over the cap.
    const isCaffeine = ingredient(ingredientId).role === 'caffeine_source';
    return { ingredientId, grams: isCaffeine ? floorTo2(grams) : roundTo2(grams) };
  });

  const warnings: Warning[] = [];
  if (input.mode === 'max') warnings.push('max_mode');
  const needsDilution = base.caffeineShare.some(
    ({ ingredient: id }) => caffeineRange(ingredient(id)).max >= HIGH_POTENCY_MG_PER_G,
  );
  if (needsDilution) warnings.push('geometric_dilution');
  if (maxServingsPerDay < 2) warnings.push('daily_limit_low');

  return {
    kind: 'ok',
    result: {
      caffeineTargetMg,
      caffeinePerServingMg: { min: caffeineMin, max: caffeineMax },
      capsulesPerServing,
      perServing,
      perCapsule,
      batch,
      batchCapsules: capsulesPerServing * input.batchServings,
      maxServingsPerDay,
      warnings,
    },
  };
}
```

- [ ] **Step 4: Create the public surface**

```ts
export { calculate } from './calculate';
export { validateInput } from './validate';
export * from './constants';
export type * from './types';
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/lib/calculator/calculate.test.ts`
Expected: PASS. 18 tests.

- [ ] **Step 6: Commit**

```bash
git add src/lib/calculator/calculate.ts src/lib/calculator/calculate.test.ts src/lib/calculator/index.ts
git commit -m "feat(calculator): compute capped caffeine blend, capsules, filler and batch"
```

---

### Task 6: Safety properties

**Files:**
- Create: `src/lib/calculator/safetyProperties.ts`, `src/lib/calculator/calculate.property.test.ts`

The suite is a function of the dataset so Task 7 can run the same invariants on the published data.

- [ ] **Step 1: Create the shared property suite**

```ts
import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { SCREENING_FLAGS, type Dataset } from '../../data/schema';
import { calculate } from './calculate';
import type { CalculatorInput, CalculatorResult, CapsuleSizeId, Mode, Tolerance } from './types';

/*
 * The limits are written out here on purpose instead of imported from
 * ./constants: a test that reads the cap from the code under test would pass
 * even if someone raised the cap. These numbers come from the spec (EFSA 2015).
 */
const SPEC_SINGLE_DOSE_MG = 200;
const SPEC_DAILY_MG = 400;
const SPEC_MAX_MG_PER_KG = 3;
const SLACK = 1e-6;

/**
 * The spec's safety invariants (section 7), checked on random valid inputs.
 * Shared so the same suite guards both the test fixture and the published data.
 */
export function describeSafetyProperties(label: string, data: Dataset, numRuns = 2000): void {
  const validInput: fc.Arbitrary<CalculatorInput> = fc.record({
    weightKg: fc.double({ min: 40, max: 150, noNaN: true }),
    mode: fc.constantFrom<Mode>('light', 'balanced', 'max'),
    tolerance: fc.constantFrom<Tolerance>('low', 'normal'),
    screening: fc.constant([]),
    baseId: fc.constantFrom(...data.bases.map((b) => b.id)),
    moduleIds: fc.subarray(data.modules.map((m) => m.id)),
    capsuleSize: fc.constantFrom(...data.capsules.map((c) => c.id as CapsuleSizeId)),
    batchServings: fc.integer({ min: 10, max: 200 }),
  });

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
    return outcome.kind === 'ok' ? outcome.result.caffeineTargetMg : null;
  };

  describe(`safety properties: ${label}`, () => {
    test('caffeine per serving never exceeds 200 mg nor 3 mg/kg', () =>
      forEveryResult((input, r) => {
        expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(SPEC_SINGLE_DOSE_MG + SLACK);
        expect(r.caffeinePerServingMg.max).toBeLessThanOrEqual(SPEC_MAX_MG_PER_KG * input.weightKg + SLACK);
      }));

    test('the daily maximum never exceeds 400 mg', () =>
      forEveryResult((_, r) => {
        expect(r.maxServingsPerDay).toBeGreaterThanOrEqual(1);
        expect(r.maxServingsPerDay * r.caffeinePerServingMg.max).toBeLessThanOrEqual(SPEC_DAILY_MG + SLACK);
      }));

    test('batch caffeine, after rounding, never exceeds the per-serving cap', () =>
      forEveryResult((input, r) => {
        const contentMax = new Map(data.ingredients.map((i) => [i.id, i.caffeineMgPerG?.max ?? 0]));
        const batchCaffeineMg = r.batch.reduce((sum, line) => sum + line.grams * (contentMax.get(line.ingredientId) ?? 0), 0);
        expect(batchCaffeineMg).toBeLessThanOrEqual(r.caffeinePerServingMg.max * input.batchServings + SLACK);
      }));

    test('everything physically fits into the capsules and nothing is negative', () =>
      forEveryResult((input, r) => {
        const density = new Map(data.ingredients.map((i) => [i.id, i.bulkDensityGPerMl]));
        const capsule = data.capsules.find((c) => c.id === input.capsuleSize)!;
        const volume = r.perCapsule.reduce((sum, a) => sum + a.mg / 1000 / density.get(a.ingredientId)!, 0);
        expect(volume).toBeLessThanOrEqual(capsule.volumeMl + SLACK);
        for (const a of r.perServing) expect(a.mg).toBeGreaterThanOrEqual(0);
        for (const b of r.batch) expect(b.grams).toBeGreaterThanOrEqual(0);
      }));

    test('modes are ordered light ≤ balanced ≤ max', () =>
      fc.assert(
        fc.property(validInput, (input) => {
          const [light, balanced, max] = (['light', 'balanced', 'max'] as const).map((mode) => targetFor(input, { mode }));
          if (light !== null && balanced !== null) expect(light).toBeLessThanOrEqual(balanced);
          if (balanced !== null && max !== null) expect(balanced).toBeLessThanOrEqual(max);
        }),
        { numRuns },
      ));

    test('low tolerance never raises the dose', () =>
      fc.assert(
        fc.property(validInput, (input) => {
          const low = targetFor(input, { tolerance: 'low' });
          const normal = targetFor(input, { tolerance: 'normal' });
          if (low !== null && normal !== null) expect(low).toBeLessThanOrEqual(normal);
        }),
        { numRuns },
      ));

    test('any screening flag always blocks', () =>
      fc.assert(
        fc.property(validInput, fc.subarray([...SCREENING_FLAGS], { minLength: 1 }), (input, screening) => {
          expect(calculate({ ...input, screening }, data).kind).toBe('blocked');
        }),
        { numRuns },
      ));
  });
}
```

- [ ] **Step 2: Run it against the fixture**

```ts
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
```

- [ ] **Step 3: Run the tests**

Run: `npx vitest run src/lib/calculator/calculate.property.test.ts`
Expected: PASS. 8 tests (7 properties at 2000 runs each, plus the fixture-coverage guard).

- [ ] **Step 4: Prove the suite can fail (mutation check).** The suite writes its limits out as literals and does **not** import them from `constants.ts`. An earlier draft imported them; raising the cap in `constants.ts` then raised the test's limit too, and the suite stayed green. Apply each mutation below to `src/lib/calculator/constants.ts` one at a time, run `npx vitest run src/lib/calculator/calculate.property.test.ts`, then revert with `git checkout src/lib/calculator/constants.ts`:

| Mutation | Expected |
|---|---|
| `SINGLE_DOSE_CAP_MG = 200` → `250` | `1 failed` (per-serving cap) |
| `DAILY_CAP_MG = 400` → `600` | `1 failed` (daily cap) |
| `max: MAX_MG_PER_KG` → `max: 3.5` | `1 failed` (3 mg/kg) |
| `low: 0.7` → `low: 1.2` | `2 failed` (tolerance never raises the dose, mg/kg cap) |

After reverting, rerun and expect `8 passed`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/calculator/safetyProperties.ts src/lib/calculator/calculate.property.test.ts
git commit -m "test(calculator): add property-based safety invariants"
```

---

### Task 7: Data loader, seed data and the production gate

**Files:**
- Create: `src/data/load.ts`, `src/data/ingredients.yaml`, `src/data/bases.yaml`, `src/data/modules.yaml`, `src/data/capsules.yaml`, `src/data/published.property.test.ts`

The seed is deliberately minimal and **all draft**: one caffeine source, the filler, one base and the two capsule sizes. Plan 2 replaces it with researched, approved data.

- [ ] **Step 1: Create the loader**

```ts
import { parse } from 'yaml';
import { assertNoDrafts, listDrafts, parseDataset, type Dataset } from './schema';

/*
 * Build-time only. Pages import `dataset` from here and pass it to the
 * calculator island as a prop, so neither `yaml` nor this file ships to the
 * browser.
 */
const files = import.meta.glob<string>('./*.yaml', { query: '?raw', import: 'default', eager: true });

function read(name: string): unknown {
  const raw = files[`./${name}.yaml`];
  if (raw === undefined) throw new Error(`Missing src/data/${name}.yaml`);
  return parse(raw);
}

export const dataset: Dataset = parseDataset({
  ingredients: read('ingredients'),
  bases: read('bases'),
  modules: read('modules'),
  capsules: read('capsules'),
});

/** Set by the production deploy workflow. Preview and dev builds may contain drafts. */
if (process.env.BRAINZAP_REQUIRE_APPROVED === '1') assertNoDrafts(dataset);

export const hasDrafts: boolean = listDrafts(dataset).length > 0;
```

- [ ] **Step 2: Create `src/data/ingredients.yaml`**

```yaml
- id: caffeine_anhydrous
  name: { cs: Kofein bezvodý }
  role: caffeine_source
  caffeineMgPerG: { min: 985, max: 1015 }
  bulkDensityGPerMl: 0.4
  status: draft
  sources: []
- id: beetroot
  name: { cs: Červená řepa }
  role: filler
  bulkDensityGPerMl: 0.55
  status: draft
  sources: []
```

- [ ] **Step 3: Create `src/data/bases.yaml`**

```yaml
- id: easy
  name: { cs: Easy }
  filler: beetroot
  caffeineShare:
    - { ingredient: caffeine_anhydrous, share: 1 }
  status: draft
  sources: []
```

- [ ] **Step 4: Create `src/data/modules.yaml`**

```yaml
[]
```

- [ ] **Step 5: Create `src/data/capsules.yaml`**

```yaml
- id: '0'
  volumeMl: 0.68
  status: draft
  sources: []
- id: '00'
  volumeMl: 0.95
  status: draft
  sources: []
```

- [ ] **Step 6: Run the safety properties on the published data**

```ts
import { describeSafetyProperties } from '../lib/calculator/safetyProperties';
import { dataset } from './load';

// The same invariants, on the data the site actually publishes.
describeSafetyProperties('published dataset (src/data)', dataset);
```

Run: `npx vitest run src/data/published.property.test.ts`
Expected: PASS. 7 tests.

- [ ] **Step 7: Prove the production gate.** The gate fires when a page imports `load.ts`, which happens from Task 10 on. Until then, prove it through Vitest:

Run: `BRAINZAP_REQUIRE_APPROVED=1 npx vitest run src/data/published.property.test.ts`
Expected: FAIL with `Production build refused: unapproved data entries: ingredient:caffeine_anhydrous, ingredient:beetroot, base:easy, capsule:0, capsule:00`

- [ ] **Step 8: Run the whole suite**

Run: `npm test`
Expected: PASS. 60 tests in 5 files.

- [ ] **Step 9: Commit**

```bash
git add src/data/load.ts src/data/*.yaml src/data/published.property.test.ts
git commit -m "feat(data): load YAML dataset with draft seed and production gate"
```

---

### Task 8: i18n plumbing and Czech UI strings

**Files:**
- Create: `src/i18n/config.ts`, `src/i18n/ui.ts`

Only `cs` exists for now. Adding `en` later means adding it to `LOCALES` and `LOCALE_TAGS`, to `ui`, and to `astro.config.mjs` `i18n.locales`. The `satisfies Record<Locale, …>` makes TypeScript list every missing key.

- [ ] **Step 1: Create `src/i18n/config.ts`**

```ts
/**
 * Locale plumbing. Czech is the default and is served unprefixed; English will
 * live under /en/ once translated. Everything locale-aware imports from here.
 */
export const LOCALES = ['cs'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'cs';

export const LOCALE_TAGS: Record<Locale, string> = { cs: 'cs-CZ' };
```

- [ ] **Step 2: Create `src/i18n/ui.ts`**

```ts
import type { Locale } from './config';

export const ui = {
  cs: {
    'site.name': 'BrainZap!',
    'site.tagline': 'Otevřený recept na domácí kofeinové kapsle.',
    'nav.home': 'Úvod',
    'nav.calculator': 'Míchačka',
    'nav.ingredients': 'Ingredience',
    'nav.modules': 'Moduly',
    'nav.howto': 'Jak plnit kapsle',
    'nav.safety': 'Bezpečnost',
    'nav.about': 'O projektu',
    'draft.banner': 'Pracovní verze: údaje zatím nejsou ověřené. Nepoužívejte je k přípravě směsi.',
    'footer.license': 'Kód MIT, obsah CC BY-SA 4.0.',
    'footer.disclaimer': 'Orientační informace, nejde o lékařskou radu.',

    'calc.ack.text':
      'Míchačka je orientační nástroj. Nejde o lékařskou radu a výsledek nenahrazuje konzultaci s lékařem nebo lékárníkem.',
    'calc.ack.confirm': 'Rozumím a chci pokračovat',
    'calc.screening.legend': 'Týká se vás něco z následujícího?',
    'calc.screening.pregnancy_or_breastfeeding': 'Jsem těhotná nebo kojím',
    'calc.screening.under_18': 'Je mi méně než 18 let',
    'calc.screening.heart_or_blood_pressure': 'Mám onemocnění srdce nebo vysoký krevní tlak',
    'calc.screening.medication': 'Užívám léky (např. antidepresiva, léky na ředění krve)',
    'calc.weight': 'Hmotnost (kg)',
    'calc.mode.legend': 'Síla směsi',
    'calc.mode.light': 'Light: slabší, víc plnidla',
    'calc.mode.balanced': 'Balanced: v doporučených hodnotách',
    'calc.mode.max': 'Max: nejvíc kofeinu, jaké lze bezpečně doporučit',
    'calc.tolerance.legend': 'Jak snášíte kofein?',
    'calc.tolerance.normal': 'Běžně (piju kávu bez potíží)',
    'calc.tolerance.low': 'Citlivě (po kávě se mi buší srdce nebo špatně spím)',
    'calc.base': 'Základ',
    'calc.modules.legend': 'Volitelné moduly',
    'calc.capsule': 'Velikost kapsle',
    'calc.batch': 'Počet dávek v šarži',
    'calc.submit': 'Spočítat směs',

    'calc.blocked.title': 'Směs vám nespočítáme',
    'calc.blocked.text':
      'U zaškrtnutých situací může být kofein i byliny ze směsi rizikové. Poraďte se prosím s lékařem nebo lékárníkem.',
    'calc.invalid.title': 'Zkontrolujte prosím zadání',
    'calc.invalid.weightKg': 'Hmotnost musí být mezi 40 a 150 kg.',
    'calc.invalid.batchServings': 'Počet dávek musí být celé číslo mezi 10 a 200.',
    'calc.invalid.other': 'Některá volba není platná. Obnovte prosím stránku.',
    'calc.unfeasible.too_many_capsules': 'Směs se nevejde do 3 kapslí na dávku. Zvolte kapsli 00 nebo odeberte modul.',
    'calc.unfeasible.daily_limit_below_one': 'Zvolené moduly překračují bezpečný denní limit. Odeberte některý modul.',

    'calc.result.title': 'Vaše směs',
    'calc.result.caffeine': 'Kofein na dávku',
    'calc.result.capsules': 'Kapslí na dávku',
    'calc.result.maxPerDay': 'Nejvýše dávek denně',
    'calc.result.perCapsule': 'Složení jedné kapsle',
    'calc.result.batch': 'Navážka pro celou šarži',
    'calc.result.ingredient': 'Ingredience',
    'calc.result.amountMg': 'mg',
    'calc.result.amountG': 'g',
    'calc.warning.max_mode':
      'Režim Max obsahuje hodně kofeinu. Neužívejte jej večer, nekombinujte s kávou ani energetickými nápoji a při bušení srdce přestaňte.',
    'calc.warning.geometric_dilution':
      'Čistý kofein nejdřív promíchejte se stejným množstvím matchy, pak postupně přidávejte zbytek (postupné ředění). Jinak mohou některé kapsle obsahovat násobnou dávku.',
    'calc.warning.daily_limit_low': 'Kvůli limitům modulů užívejte nejvýše jednu dávku denně.',
  },
} as const satisfies Record<Locale, Record<string, string>>;

export type UiKey = keyof (typeof ui)['cs'];

export function t(locale: Locale, key: UiKey): string {
  return ui[locale][key];
}
```

- [ ] **Step 3: Type-check**

Run: `npm run check`
Expected: `- 0 errors`

- [ ] **Step 4: Commit**

```bash
git add src/i18n
git commit -m "feat(i18n): add locale config and Czech UI strings"
```

---

### Task 9: Calculator UI

**Files:**
- Create: `src/components/Calculator/Calculator.test.tsx`, `src/components/Calculator/Calculator.tsx`, `src/components/Calculator/CalculatorForm.tsx`, `src/components/Calculator/CalculatorOutcomeView.tsx`

The island receives the validated dataset as a prop from the page, so neither `yaml` nor `load.ts` ships to the browser. The component tests use the fixture.

- [ ] **Step 1: Write the failing component tests.** `129,2–140 mg` is the Czech-formatted caffeine range for 80 kg balanced from Task 5.

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { fixtureDataset } from '../../lib/calculator/__fixtures__/dataset';
import Calculator from './Calculator';

afterEach(cleanup);

async function acknowledge() {
  render(<Calculator dataset={fixtureDataset} locale="cs" />);
  await userEvent.click(screen.getByRole('button', { name: 'Rozumím a chci pokračovat' }));
}

async function fillWeightAndSubmit(weight: string) {
  await userEvent.type(screen.getByLabelText('Hmotnost (kg)'), weight);
  await userEvent.click(screen.getByRole('button', { name: 'Spočítat směs' }));
}

describe('Calculator', () => {
  test('shows nothing to calculate before the disclaimer is acknowledged', () => {
    render(<Calculator dataset={fixtureDataset} locale="cs" />);
    expect(screen.queryByLabelText('Hmotnost (kg)')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Spočítat směs' })).toBeNull();
  });

  test('computes a blend after acknowledgement', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80');
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
    expect(screen.getByText('129,2–140 mg')).toBeTruthy();
  });

  test('a screening flag blocks the result visibly', async () => {
    await acknowledge();
    await userEvent.click(screen.getByLabelText('Je mi méně než 18 let'));
    await fillWeightAndSubmit('80');
    expect(screen.getByRole('alert').textContent).toContain('Směs vám nespočítáme');
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
  });

  test('max mode always shows its warning', async () => {
    await acknowledge();
    await userEvent.click(screen.getByLabelText(/^Max:/));
    await fillWeightAndSubmit('80');
    expect(screen.getByText(/Režim Max obsahuje hodně kofeinu/)).toBeTruthy();
  });

  test('an out-of-range weight is explained, not computed', async () => {
    await acknowledge();
    await fillWeightAndSubmit('30');
    expect(screen.getByRole('alert').textContent).toContain('Hmotnost musí být mezi 40 a 150 kg.');
  });

  test('a Czech decimal comma is accepted', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80,0');
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/Calculator`
Expected: FAIL. `Failed to resolve import "./Calculator"`.

- [ ] **Step 3: Create the form.** It accepts a Czech decimal comma in the weight field.

```tsx
import { useState, type FormEvent } from 'react';
import { SCREENING_FLAGS, type Dataset, type ScreeningFlag } from '../../data/schema';
import type { Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import type { CalculatorInput, CapsuleSizeId, Mode, Tolerance } from '../../lib/calculator';

interface Props {
  dataset: Dataset;
  locale: Locale;
  onSubmit: (input: CalculatorInput) => void;
}

const MODES: Mode[] = ['light', 'balanced', 'max'];
const TOLERANCES: Tolerance[] = ['normal', 'low'];

export default function CalculatorForm({ dataset, locale, onSubmit }: Props) {
  const [screening, setScreening] = useState<ScreeningFlag[]>([]);
  const [weightKg, setWeightKg] = useState('');
  const [mode, setMode] = useState<Mode>('balanced');
  const [tolerance, setTolerance] = useState<Tolerance>('normal');
  const [baseId, setBaseId] = useState(dataset.bases[0]?.id ?? '');
  const [moduleIds, setModuleIds] = useState<string[]>([]);
  const [capsuleSize, setCapsuleSize] = useState<CapsuleSizeId>('00');
  const [batchServings, setBatchServings] = useState('60');

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit({
      weightKg: Number.parseFloat(weightKg.replace(',', '.')),
      mode,
      tolerance,
      screening,
      baseId,
      moduleIds,
      capsuleSize,
      batchServings: Number(batchServings),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="calc-form">
      <fieldset>
        <legend>{t(locale, 'calc.screening.legend')}</legend>
        {SCREENING_FLAGS.map((flag) => (
          <label key={flag}>
            <input type="checkbox" checked={screening.includes(flag)} onChange={() => setScreening(toggle(screening, flag))} />
            {t(locale, `calc.screening.${flag}`)}
          </label>
        ))}
      </fieldset>

      <label>
        {t(locale, 'calc.weight')}
        <input type="text" inputMode="decimal" required value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
      </label>

      <fieldset>
        <legend>{t(locale, 'calc.mode.legend')}</legend>
        {MODES.map((m) => (
          <label key={m}>
            <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
            {t(locale, `calc.mode.${m}`)}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend>{t(locale, 'calc.tolerance.legend')}</legend>
        {TOLERANCES.map((tol) => (
          <label key={tol}>
            <input type="radio" name="tolerance" checked={tolerance === tol} onChange={() => setTolerance(tol)} />
            {t(locale, `calc.tolerance.${tol}`)}
          </label>
        ))}
      </fieldset>

      {dataset.bases.length > 1 && (
        <label>
          {t(locale, 'calc.base')}
          <select value={baseId} onChange={(e) => setBaseId(e.target.value)}>
            {dataset.bases.map((b) => (
              <option key={b.id} value={b.id}>{b.name[locale]}</option>
            ))}
          </select>
        </label>
      )}

      {dataset.modules.length > 0 && (
        <fieldset>
          <legend>{t(locale, 'calc.modules.legend')}</legend>
          {dataset.modules.map((m) => (
            <label key={m.id}>
              <input type="checkbox" checked={moduleIds.includes(m.id)} onChange={() => setModuleIds(toggle(moduleIds, m.id))} />
              {m.name[locale]}
            </label>
          ))}
        </fieldset>
      )}

      <label>
        {t(locale, 'calc.capsule')}
        <select value={capsuleSize} onChange={(e) => setCapsuleSize(e.target.value as CapsuleSizeId)}>
          {dataset.capsules.map((c) => (
            <option key={c.id} value={c.id}>{c.id}</option>
          ))}
        </select>
      </label>

      <label>
        {t(locale, 'calc.batch')}
        <input type="number" min={10} max={200} step={1} required value={batchServings} onChange={(e) => setBatchServings(e.target.value)} />
      </label>

      <button type="submit">{t(locale, 'calc.submit')}</button>
    </form>
  );
}
```

- [ ] **Step 4: Create the outcome view.** The `switch` covers every `CalculatorOutcome` kind, so TypeScript fails if a new kind is added and not rendered.

```tsx
import type { Dataset } from '../../data/schema';
import type { Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import type { CalculatorOutcome } from '../../lib/calculator';

interface Props {
  outcome: CalculatorOutcome;
  dataset: Dataset;
  locale: Locale;
}

const mg = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 });
const grams = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CalculatorOutcomeView({ outcome, dataset, locale }: Props) {
  const nameOf = (id: string) => dataset.ingredients.find((i) => i.id === id)?.name[locale] ?? id;

  switch (outcome.kind) {
    case 'blocked':
      return (
        <section role="alert" className="calc-blocked">
          <h2>{t(locale, 'calc.blocked.title')}</h2>
          <p>{t(locale, 'calc.blocked.text')}</p>
          <ul>{outcome.flags.map((flag) => <li key={flag}>{t(locale, `calc.screening.${flag}`)}</li>)}</ul>
        </section>
      );
    case 'invalid':
      return (
        <section role="alert" className="calc-invalid">
          <h2>{t(locale, 'calc.invalid.title')}</h2>
          <ul>
            {outcome.errors.map((e) => (
              <li key={`${e.field}-${e.code}`}>
                {e.field === 'weightKg' || e.field === 'batchServings'
                  ? t(locale, `calc.invalid.${e.field}`)
                  : t(locale, 'calc.invalid.other')}
              </li>
            ))}
          </ul>
        </section>
      );
    case 'unfeasible':
      return <p role="alert" className="calc-unfeasible">{t(locale, `calc.unfeasible.${outcome.reason}`)}</p>;
    case 'ok': {
      const r = outcome.result;
      return (
        <section className="calc-result" aria-live="polite">
          <h2>{t(locale, 'calc.result.title')}</h2>
          {r.warnings.map((w) => (
            <p key={w} role="note" className={`calc-warning calc-warning--${w}`}>{t(locale, `calc.warning.${w}`)}</p>
          ))}
          <dl>
            <dt>{t(locale, 'calc.result.caffeine')}</dt>
            <dd>{mg.format(r.caffeinePerServingMg.min)}–{mg.format(r.caffeinePerServingMg.max)} mg</dd>
            <dt>{t(locale, 'calc.result.capsules')}</dt>
            <dd>{r.capsulesPerServing}</dd>
            <dt>{t(locale, 'calc.result.maxPerDay')}</dt>
            <dd>{r.maxServingsPerDay}</dd>
          </dl>
          <h3>{t(locale, 'calc.result.perCapsule')}</h3>
          <table>
            <thead><tr><th>{t(locale, 'calc.result.ingredient')}</th><th>{t(locale, 'calc.result.amountMg')}</th></tr></thead>
            <tbody>
              {r.perCapsule.map((a) => (
                <tr key={a.ingredientId}><td>{nameOf(a.ingredientId)}</td><td>{mg.format(a.mg)}</td></tr>
              ))}
            </tbody>
          </table>
          <h3>{t(locale, 'calc.result.batch')} ({r.batchCapsules} ×)</h3>
          <table>
            <thead><tr><th>{t(locale, 'calc.result.ingredient')}</th><th>{t(locale, 'calc.result.amountG')}</th></tr></thead>
            <tbody>
              {r.batch.map((b) => (
                <tr key={b.ingredientId}><td>{nameOf(b.ingredientId)}</td><td>{grams.format(b.grams)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      );
    }
  }
}
```

- [ ] **Step 5: Create the island.** Nothing renders except the disclaimer until it is acknowledged (spec 6.2).

```tsx
import { useState } from 'react';
import type { Dataset } from '../../data/schema';
import type { Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import { calculate, type CalculatorOutcome } from '../../lib/calculator';
import CalculatorForm from './CalculatorForm';
import CalculatorOutcomeView from './CalculatorOutcomeView';

interface Props {
  /** Validated at build time by src/data/load.ts and serialized into the page. */
  dataset: Dataset;
  locale: Locale;
}

export default function Calculator({ dataset, locale }: Props) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [outcome, setOutcome] = useState<CalculatorOutcome | null>(null);

  if (!acknowledged) {
    return (
      <section className="calc-ack">
        <p>{t(locale, 'calc.ack.text')}</p>
        <button type="button" onClick={() => setAcknowledged(true)}>{t(locale, 'calc.ack.confirm')}</button>
      </section>
    );
  }

  return (
    <div className="calc">
      <CalculatorForm dataset={dataset} locale={locale} onSubmit={(input) => setOutcome(calculate(input, dataset))} />
      {outcome && <CalculatorOutcomeView outcome={outcome} dataset={dataset} locale={locale} />}
    </div>
  );
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx vitest run src/components/Calculator`
Expected: PASS. 6 tests.

- [ ] **Step 7: Commit**

```bash
git add src/components/Calculator
git commit -m "feat(calculator): add React island with disclaimer gate, safety screen and results"
```

---

### Task 10: Layout, styles and shared components

**Files:**
- Create: `src/styles/global.css`, `src/components/SiteHeader.astro`, `src/components/SiteFooter.astro`, `src/components/SourceList.astro`, `src/layouts/BaseLayout.astro`, `public/favicon.svg`

`BaseLayout` imports `hasDrafts`, so from here on every page shows the draft banner while any data entry is a draft.

- [ ] **Step 1: Create `src/styles/global.css`** (palette from the 2023 `brainzap-app`)

```css
/* Palette carried over from brainzap-app (README style guide, 2023). */
:root {
  --bz-paper: #f7efed;
  --bz-ink: #1b1117;
  --bz-zap: #16d90c;
  --bz-rose: #e9b6c2;
  --bz-mauve: #c497a4;
  --bz-warn: #b3261e;
  --bz-max-width: 46rem;
  color-scheme: light;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  line-height: 1.6;
  color: var(--bz-ink);
  background: var(--bz-paper);
}
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; }
main { flex: 1; width: 100%; max-width: var(--bz-max-width); margin: 0 auto; padding: 1.5rem 1rem 3rem; }
a { color: inherit; text-decoration-color: var(--bz-zap); text-decoration-thickness: 2px; }
.site-header { background: var(--bz-ink); color: var(--bz-paper); }
.site-header nav { max-width: var(--bz-max-width); margin: 0 auto; padding: 0.75rem 1rem; display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; }
.site-header .brand { font-weight: 700; color: var(--bz-zap); text-decoration: none; margin-right: auto; }
.site-header a[aria-current='page'] { text-decoration-color: var(--bz-rose); }
.site-footer { border-top: 1px solid var(--bz-mauve); padding: 1rem; text-align: center; font-size: 0.875rem; }
.draft-banner { background: var(--bz-warn); color: #fff; padding: 0.5rem 1rem; text-align: center; font-weight: 600; margin: 0; }
table { border-collapse: collapse; width: 100%; margin: 0.5rem 0 1.5rem; }
th, td { text-align: left; padding: 0.35rem 0.5rem; border-bottom: 1px solid var(--bz-mauve); }
td:last-child, th:last-child { text-align: right; font-variant-numeric: tabular-nums; }
fieldset { border: 1px solid var(--bz-mauve); border-radius: 0.5rem; margin: 0 0 1rem; }
.calc-form label, .calc-form fieldset label { display: block; margin: 0.35rem 0; }
.calc-form input[type='text'], .calc-form input[type='number'], .calc-form select { display: block; margin-top: 0.25rem; padding: 0.4rem; font: inherit; }
button { font: inherit; padding: 0.6rem 1.2rem; border: 0; border-radius: 0.5rem; background: var(--bz-ink); color: var(--bz-zap); cursor: pointer; }
.calc-warning, .calc-blocked, .calc-invalid, .calc-unfeasible { border-left: 4px solid var(--bz-warn); background: #fff; padding: 0.75rem 1rem; }
```

- [ ] **Step 2: Create `src/components/SiteHeader.astro`**

```astro
---
import { DEFAULT_LOCALE } from '../i18n/config';
import { t, type UiKey } from '../i18n/ui';

const locale = DEFAULT_LOCALE;
const links: { href: string; key: UiKey }[] = [
  { href: '/michacka', key: 'nav.calculator' },
  { href: '/ingredience', key: 'nav.ingredients' },
  { href: '/moduly', key: 'nav.modules' },
  { href: '/jak-plnit-kapsle', key: 'nav.howto' },
  { href: '/bezpecnost', key: 'nav.safety' },
  { href: '/o-projektu', key: 'nav.about' },
];
const current = Astro.url.pathname.replace(/\/$/, '');
---
<header class="site-header">
  <nav aria-label="Hlavní navigace">
    <a class="brand" href="/">{t(locale, 'site.name')}</a>
    {links.map(({ href, key }) => (
      <a href={href} aria-current={current === href || current.startsWith(`${href}/`) ? 'page' : undefined}>{t(locale, key)}</a>
    ))}
  </nav>
</header>
```

- [ ] **Step 3: Create `src/components/SiteFooter.astro`**

```astro
---
import { DEFAULT_LOCALE } from '../i18n/config';
import { t } from '../i18n/ui';
const locale = DEFAULT_LOCALE;
---
<footer class="site-footer">
  <p>{t(locale, 'footer.disclaimer')} <a href="/bezpecnost">{t(locale, 'nav.safety')}</a></p>
  <p>{t(locale, 'footer.license')} <a href="https://github.com/ceskytunak/brainzap">GitHub</a></p>
</footer>
```

- [ ] **Step 4: Create `src/components/SourceList.astro`**

```astro
---
import type { Source } from '../data/schema';
interface Props { sources: Source[] }
const { sources } = Astro.props;
const date = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium' });
---
{sources.length > 0 && (
  <section>
    <h2>Zdroje</h2>
    <ol>
      {sources.map((s) => (
        <li><a href={s.url}>{s.title}</a> ({s.publisher}, citováno {date.format(new Date(s.accessed))})</li>
      ))}
    </ol>
  </section>
)}
```

- [ ] **Step 5: Create `src/layouts/BaseLayout.astro`**

```astro
---
import '../styles/global.css';
import SiteFooter from '../components/SiteFooter.astro';
import SiteHeader from '../components/SiteHeader.astro';
import { hasDrafts } from '../data/load';
import { DEFAULT_LOCALE, LOCALE_TAGS } from '../i18n/config';
import { t } from '../i18n/ui';

interface Props {
  title: string;
  description: string;
}
const { title, description } = Astro.props;
const locale = DEFAULT_LOCALE;
const pageTitle = title === t(locale, 'site.name') ? title : `${title} | ${t(locale, 'site.name')}`;
---
<!doctype html>
<html lang={LOCALE_TAGS[locale]}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{pageTitle}</title>
    <meta name="description" content={description} />
    <link rel="canonical" href={new URL(Astro.url.pathname, Astro.site)} />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  </head>
  <body>
    {hasDrafts && <p class="draft-banner" role="status">{t(locale, 'draft.banner')}</p>}
    <SiteHeader />
    <main>
      <slot />
    </main>
    <SiteFooter />
  </body>
</html>
```

- [ ] **Step 6: Create `public/favicon.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#1b1117"/><path d="M18 3 7 18h8l-2 11 12-16h-8z" fill="#16d90c"/></svg>
```

- [ ] **Step 7: Type-check**

Run: `npm run check`
Expected: `- 0 errors`

- [ ] **Step 8: Commit**

```bash
git add src/styles src/components/SiteHeader.astro src/components/SiteFooter.astro src/components/SourceList.astro src/layouts public/favicon.svg
git commit -m "feat(site): add base layout, header, footer, sources list and styles"
```

---

### Task 11: Content collections and pages

**Files:**
- Create: `src/content.config.ts`, `src/content/ingredients/kofein-bezvody.md`, `src/content/ingredients/cervena-repa.md`, `src/content/pages/bezpecnost.md`, `src/content/pages/jak-plnit-kapsle.md`, `src/content/pages/o-projektu.md`, `src/pages/michacka.astro`, `src/pages/[page].astro`, `src/pages/ingredience/index.astro`, `src/pages/ingredience/[slug].astro`, `src/pages/moduly/index.astro`
- Modify: `src/pages/index.astro` (replace the Task 2 placeholder entirely)

The prose texts are first drafts in Czech. Plan 2 reviews them against sources. The safety page cites EFSA (2015). The "one teaspoon ≈ 3 200 mg" figure is the FDA's public warning about powdered caffeine, and Plan 2 Task 6 adds the citation.

- [ ] **Step 1: Create `src/content.config.ts`**

```ts
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/*
 * Prose lives here; numbers live in src/data. An ingredient or module page
 * links to its data entry through `dataId` and never repeats a number.
 */
const ingredients = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/ingredients' }),
  schema: z.object({ dataId: z.string(), summary: z.string().min(1) }),
});

const modules = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/modules' }),
  schema: z.object({ dataId: z.string(), summary: z.string().min(1) }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({ title: z.string().min(1), description: z.string().min(1) }),
});

export const collections = { ingredients, modules, pages };
```

- [ ] **Step 2: Create `src/content/ingredients/kofein-bezvody.md`**

```markdown
---
dataId: caffeine_anhydrous
summary: Čistý kofein v prášku, hlavní a nejrychlejší zdroj kofeinu ve směsi.
---

Bezvodý kofein je čistá látka v podobě bílého hořkého prášku. Ve směsi dodává většinu kofeinu.
Je velmi koncentrovaný, proto ho vždy važte na vahách s přesností na 0,01 g a před plněním ho
postupně nařeďte (viz [Jak plnit kapsle](/jak-plnit-kapsle)).
```

- [ ] **Step 3: Create `src/content/ingredients/cervena-repa.md`**

```markdown
---
dataId: beetroot
summary: Plnidlo, které dorovná objem kapsle, aby byly všechny kapsle stejné.
---

Sušená červená řepa v prášku nemá ve směsi žádný účinek. Vyplní zbytek kapsle, takže všechny
kapsle mají stejný objem a slabší varianta (Light) se plní stejně snadno jako silnější.
```

- [ ] **Step 4: Create `src/content/pages/bezpecnost.md`**

```markdown
---
title: Bezpečnost
description: Kolik kofeinu je bezpečné, komu směs nepatří a co dělat při předávkování.
---

BrainZap! je kofeinová směs. Kofein je bezpečný jen v rozumném množství, a čistý kofein v prášku je
tak koncentrovaný, že chyba při vážení může být nebezpečná. Tuhle stránku si přečtěte dřív, než
začnete míchat.

## Kolik kofeinu je bezpečné

Evropský úřad pro bezpečnost potravin (EFSA) v roce 2015 vyhodnotil, že u zdravých dospělých:

- **jednorázová dávka do 200 mg** (zhruba 3 mg na kilogram hmotnosti) nepředstavuje zdravotní riziko,
- **celkový denní příjem do 400 mg** nepředstavuje zdravotní riziko,
- těhotným a kojícím ženám stačí **do 200 mg denně**.

Do denního limitu se počítá všechen kofein: káva, čaj, kola, energetické nápoje i čokoláda.
Míchačka nikdy nespočítá dávku nad těmito limity, ale nevidí, co jste ten den už vypili.

Zdroj: [EFSA, Scientific Opinion on the safety of caffeine (2015)](https://doi.org/10.2903/j.efsa.2015.4102)

## Komu směs nepatří

- těhotným a kojícím ženám,
- lidem mladším 18 let,
- lidem s onemocněním srdce, poruchou srdečního rytmu nebo vysokým krevním tlakem,
- lidem, kteří užívají léky. Kofein i některé byliny se s léky ovlivňují. Zeptejte se lékárníka.

## Čistý kofein v prášku

Jedna čajová lžička čistého kofeinu obsahuje kolem 3 200 mg, což je víc než osminásobek denního
limitu. Kofein proto nikdy neodměřujte lžičkou, jen na vahách s přesností na 0,01 g, a vždy ho
nejdřív postupně nařeďte (viz [Jak plnit kapsle](/jak-plnit-kapsle)). Prášek skladujte mimo dosah
dětí a zvířat, v označené nádobě.

## Příznaky, že je kofeinu příliš

Bušení srdce, třes, neklid a úzkost, nevolnost, bolest hlavy a nespavost. Pokud se objeví, další
dávku nebrat.

**Okamžitě volejte 155**, pokud se objeví bolest na hrudi, nepravidelný tep, zmatenost nebo křeče.

Při podezření na předávkování poradí nonstop **Toxikologické informační středisko: 224 919 293**.

## Upozornění

Tento web poskytuje orientační informace. Nejde o lékařskou radu a nenahrazuje konzultaci s lékařem
nebo lékárníkem. Směs si připravujete a užíváte na vlastní odpovědnost.
```

- [ ] **Step 5: Create `src/content/pages/jak-plnit-kapsle.md`**

```markdown
---
title: Jak plnit kapsle
description: Postup od vážení po plnění kapslí, včetně postupného ředění čistého kofeinu.
---

## Co budete potřebovat

- **váhy s přesností na 0,01 g**. Kuchyňské váhy s krokem 1 g nestačí.
- prázdné želatinové nebo rostlinné kapsle velikosti 0 nebo 00,
- ruční plničku kapslí pro zvolenou velikost,
- misku, lžičku, rukavice a respirátor (jemný prášek se snadno vdechne),
- uzavíratelnou tmavou nádobu a štítek.

## Postup

1. **Spočítejte směs** v [míchačce](/michacka) a vytiskněte si navážku pro celou šarži.
2. **Navažte všechny suroviny** zvlášť a odškrtávejte si je.
3. **Postupně řeďte čistý kofein.** Smíchejte kofein se stejným objemem matchy a důkladně
   promíchejte. Přidejte stejný objem další směsi a znovu promíchejte. Opakujte, dokud není
   přimíchaná celá šarže. Kofein tak bude rovnoměrně rozložený a žádná kapsle nedostane násobnou
   dávku.
4. **Plňte kapsle** podle návodu k plničce. Prášek rozprostřete rovnoměrně a lehce upěchujte.
5. **Zkontrolujte hmotnost.** Zvažte 10 naplněných kapslí a vydělte deseti. Výsledek by se od
   míchačky neměl lišit o víc než asi 10 %.
6. **Uložte a označte.** Na štítek napište datum, sílu směsi, obsah kofeinu na dávku a nejvyšší
   počet dávek denně.

## Skladování

V suchu, chladu a temnu, mimo dosah dětí. Spotřebujte do 6 měsíců.
```

- [ ] **Step 6: Create `src/content/pages/o-projektu.md`**

```markdown
---
title: O projektu
description: Proč BrainZap! vznikl, jak je otevřený a jak se zapojit.
---

BrainZap! je otevřený recept na domácí kofeinové kapsle. Vznikl v roce 2023 jako pokus složit si
vlastní „brain booster“ z běžně dostupných surovin místo drahých hotových přípravků.

## Co je na něm otevřené

Všechno: data o ingrediencích, výpočet míchačky i texty jsou veřejně na
[GitHubu](https://github.com/ceskytunak/brainzap). Každé číslo na webu má uvedený zdroj.

- kód je pod licencí **MIT**,
- obsah (texty a data) je pod licencí **CC BY-SA 4.0**.

## Co BrainZap! není

Není to doplněk stravy na prodej, lék ani lékařská rada. Web nic neprodává a nesbírá o vás žádná
data, kalkulačka počítá jen ve vašem prohlížeči.

## Jak se zapojit

Našli jste chybu, lepší zdroj nebo máte zkušenost se směsí? Založte
[issue na GitHubu](https://github.com/ceskytunak/brainzap/issues).
```

- [ ] **Step 7: Replace `src/pages/index.astro`**

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { DEFAULT_LOCALE } from '../i18n/config';
import { t } from '../i18n/ui';
const locale = DEFAULT_LOCALE;
---
<BaseLayout title={t(locale, 'site.name')} description={t(locale, 'site.tagline')}>
  <h1>{t(locale, 'site.name')}</h1>
  <p>{t(locale, 'site.tagline')}</p>
  <p>
    BrainZap! je otevřený projekt: recept, data i kód jsou veřejně na GitHubu. Míchačka vám podle hmotnosti a zvolené
    síly spočítá složení kapsle a navážku pro celou šarži, vždy v mezích, které Evropský úřad pro bezpečnost potravin
    (EFSA) považuje za bezpečné.
  </p>
  <p><a href="/michacka">Spočítat směs</a> · <a href="/bezpecnost">Nejdřív si přečtěte, co je bezpečné</a></p>
</BaseLayout>
```

- [ ] **Step 8: Create `src/pages/michacka.astro`.** This is the only page with `client:load`.

```astro
---
import Calculator from '../components/Calculator/Calculator';
import BaseLayout from '../layouts/BaseLayout.astro';
import { dataset } from '../data/load';
import { DEFAULT_LOCALE } from '../i18n/config';
import { t } from '../i18n/ui';
const locale = DEFAULT_LOCALE;
---
<BaseLayout title={t(locale, 'nav.calculator')} description="Spočítejte si složení kofeinových kapslí podle své hmotnosti.">
  <h1>{t(locale, 'nav.calculator')}</h1>
  <Calculator client:load dataset={dataset} locale={locale} />
</BaseLayout>
```

- [ ] **Step 9: Create `src/pages/[page].astro`**

```astro
---
import { getCollection, render } from 'astro:content';
import BaseLayout from '../layouts/BaseLayout.astro';

/** Prose pages: /bezpecnost, /jak-plnit-kapsle, /o-projektu. */
export async function getStaticPaths() {
  const pages = await getCollection('pages');
  return pages.map((entry) => ({ params: { page: entry.id }, props: { entry } }));
}

const { entry } = Astro.props as { entry: Awaited<ReturnType<typeof getCollection<'pages'>>>[number] };
const { Content } = await render(entry);
---
<BaseLayout title={entry.data.title} description={entry.data.description}>
  <h1>{entry.data.title}</h1>
  <Content />
</BaseLayout>
```

- [ ] **Step 10: Create `src/pages/ingredience/index.astro`**

```astro
---
import { getCollection } from 'astro:content';
import BaseLayout from '../../layouts/BaseLayout.astro';
import { dataset } from '../../data/load';
import { DEFAULT_LOCALE } from '../../i18n/config';
import { t } from '../../i18n/ui';

const locale = DEFAULT_LOCALE;
const entries = (await getCollection('ingredients')).map((entry) => {
  const data = dataset.ingredients.find((i) => i.id === entry.data.dataId);
  if (data === undefined) throw new Error(`src/content/ingredients/${entry.id}.md: unknown dataId "${entry.data.dataId}"`);
  return { entry, data };
});
entries.sort((a, b) => a.data.name[locale].localeCompare(b.data.name[locale], 'cs'));
---
<BaseLayout title={t(locale, 'nav.ingredients')} description="Ingredience, ze kterých se BrainZap! míchá, s ověřenými zdroji.">
  <h1>{t(locale, 'nav.ingredients')}</h1>
  <ul>
    {entries.map(({ entry, data }) => (
      <li><a href={`/ingredience/${entry.id}`}>{data.name[locale]}</a>: {entry.data.summary}</li>
    ))}
  </ul>
</BaseLayout>
```

- [ ] **Step 11: Create `src/pages/ingredience/[slug].astro`**

```astro
---
import { getCollection, render } from 'astro:content';
import SourceList from '../../components/SourceList.astro';
import BaseLayout from '../../layouts/BaseLayout.astro';
import { dataset } from '../../data/load';
import type { Ingredient } from '../../data/schema';
import { DEFAULT_LOCALE } from '../../i18n/config';

export async function getStaticPaths() {
  const entries = await getCollection('ingredients');
  return entries.map((entry) => {
    const data = dataset.ingredients.find((i) => i.id === entry.data.dataId);
    if (data === undefined) throw new Error(`src/content/ingredients/${entry.id}.md: unknown dataId "${entry.data.dataId}"`);
    return { params: { slug: entry.id }, props: { entry, data } };
  });
}

const { entry, data } = Astro.props as {
  entry: Awaited<ReturnType<typeof getCollection<'ingredients'>>>[number];
  data: Ingredient;
};
const { Content } = await render(entry);
const locale = DEFAULT_LOCALE;
const mg = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 });
---
<BaseLayout title={data.name[locale]} description={entry.data.summary}>
  <h1>{data.name[locale]}</h1>
  {data.caffeineMgPerG && (
    <p><strong>Obsah kofeinu:</strong> {mg.format(data.caffeineMgPerG.min)}–{mg.format(data.caffeineMgPerG.max)} mg na gram</p>
  )}
  <Content />
  <SourceList sources={data.sources} />
</BaseLayout>
```

- [ ] **Step 12: Create `src/pages/moduly/index.astro`.** It renders "Moduly zatím připravujeme." while `src/content/modules/` is empty.

```astro
---
import { getCollection, render } from 'astro:content';
import SourceList from '../../components/SourceList.astro';
import BaseLayout from '../../layouts/BaseLayout.astro';
import { dataset } from '../../data/load';
import { DEFAULT_LOCALE } from '../../i18n/config';
import { t } from '../../i18n/ui';

const locale = DEFAULT_LOCALE;
const mg = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 2 });
const nameOf = (id: string) => dataset.ingredients.find((i) => i.id === id)?.name[locale] ?? id;
const modules = await Promise.all(
  (await getCollection('modules')).map(async (entry) => {
    const data = dataset.modules.find((m) => m.id === entry.data.dataId);
    if (data === undefined) throw new Error(`src/content/modules/${entry.id}.md: unknown dataId "${entry.data.dataId}"`);
    return { entry, data, Content: (await render(entry)).Content };
  }),
);
---
<BaseLayout title={t(locale, 'nav.modules')} description="Volitelné doplňky k základní směsi a jejich pevné dávky.">
  <h1>{t(locale, 'nav.modules')}</h1>
  {modules.length === 0 && <p>Moduly zatím připravujeme.</p>}
  {modules.map(({ data, Content }) => (
    <section id={data.id}>
      <h2>{data.name[locale]}</h2>
      <table>
        <thead><tr><th>Ingredience</th><th>mg na dávku</th></tr></thead>
        <tbody>
          {data.ingredients.map((i) => <tr><td>{nameOf(i.ingredient)}</td><td>{mg.format(i.mgPerServing)}</td></tr>)}
        </tbody>
      </table>
      <Content />
      {data.contraindications.length > 0 && (
        <p><strong>Nevhodné:</strong> {data.contraindications.map((f) => t(locale, `calc.screening.${f}`)).join('; ')}</p>
      )}
      <SourceList sources={data.sources} />
    </section>
  ))}
</BaseLayout>
```

- [ ] **Step 13: Build**

Run: `npm run build`
Expected: `9 page(s) built`. The routes are `/`, `/michacka`, `/bezpecnost`, `/jak-plnit-kapsle`, `/o-projektu`, `/ingredience`, `/ingredience/kofein-bezvody`, `/ingredience/cervena-repa` and `/moduly`. A `[WARN] ... collection "modules" does not exist or is empty` is expected until Plan 2 adds modules.

- [ ] **Step 14: Confirm the production gate now stops the build**

Run: `BRAINZAP_REQUIRE_APPROVED=1 npm run build; echo "exit=$?"`
Expected: `Production build refused: unapproved data entries: ...` and `exit=1`.

- [ ] **Step 15: Confirm nothing server-side leaked into the browser bundle**

Run: `grep -l "Missing src/data" dist/_astro/*.js || echo clean`
Expected: `clean`

- [ ] **Step 16: Commit**

```bash
git add src/content.config.ts src/content src/pages
git commit -m "feat(site): add content collections, prose pages, ingredient and module pages"
```

---

### Task 12: Smoke tests in a real browser

**Files:**
- Create: `playwright.config.ts`, `e2e/smoke.spec.ts`

- [ ] **Step 1: Create `playwright.config.ts`.** Keep `--ignore-lock`: see "Verified before writing".

```ts
import { defineConfig, devices } from '@playwright/test';

// Smoke tests run against the production build served by `astro preview`.
export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:4321' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run preview -- --port 4321 --ignore-lock',
    url: 'http://localhost:4321',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
```

- [ ] **Step 2: Create `e2e/smoke.spec.ts`**

```ts
import { expect, test } from '@playwright/test';

test('home page links to the calculator and to safety', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'BrainZap!' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Spočítat směs' })).toHaveAttribute('href', '/michacka');
});

test('the calculator computes a blend in a real browser', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('80');
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toBeVisible();
  await expect(page.getByText('Navážka pro celou šarži')).toBeVisible();
});

test('the safety page is reachable from the footer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Bezpečnost' }).click();
  await expect(page).toHaveURL(/\/bezpecnost$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bezpečnost' })).toBeVisible();
});
```

- [ ] **Step 3: Run**

Run: `npx playwright install chromium && npm run build && npm run test:e2e`
Expected: `3 passed`

- [ ] **Step 4: Commit**

```bash
git add playwright.config.ts e2e
git commit -m "test(e2e): add Playwright smoke tests against the production build"
```

---

### Task 13: CI and Dependabot

**Files:**
- Create: `.github/workflows/ci.yml`, `.github/dependabot.yml`

Actions are pinned to commit SHAs resolved on 2026-12-06. Link checking is offline (internal links only) so flaky external sites never fail a PR.

- [ ] **Step 1: Create `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

# Least privilege. CI never deploys, so it never needs an OIDC token.
permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  verify:
    name: Check, test, build, links, smoke
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1

      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version-file: .nvmrc
          cache: npm

      - run: npm ci

      - name: Astro + TypeScript diagnostics
        run: npm run check

      - name: Unit and property tests
        run: npm test

      - name: Build
        run: npm run build

      # Internal links only: external sites are flaky and must not fail a PR.
      - name: Check links in the built site
        uses: lycheeverse/lychee-action@e7477775783ea5526144ba13e8db5eec57747ce8 # v2.9.0
        with:
          lycheeVersion: v0.24.2
          args: --offline --no-progress --root-dir ${{ github.workspace }}/dist --index-files index.html './dist/**/*.html'
          fail: true

      - name: Install Chromium for smoke tests
        run: npx playwright install --with-deps chromium

      - name: Smoke tests on the production build
        run: npm run test:e2e

  secrets:
    name: Secret scan
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
      - uses: gitleaks/gitleaks-action@e0c47f4f8be36e29cdc102c57e68cb5cbf0e8d1e # v3.0.0
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

- [ ] **Step 2: Create `.github/dependabot.yml`**

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
    groups:
      astro:
        patterns: ['astro', '@astrojs/*']
      testing:
        patterns: ['vitest', '@testing-library/*', 'jsdom', 'fast-check', '@playwright/test']
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
```

- [ ] **Step 3: Run the CI steps locally**

Run: `npm ci && npm run verify && npm run test:e2e`
Expected: `- 0 errors`, `Tests  66 passed (66)`, `9 page(s) built`, `3 passed`.

If `lychee` is installed locally (optional), also run:
`lychee --offline --no-progress --root-dir "$PWD/dist" --index-files index.html './dist/**/*.html'`
Expected: `🚫 0 Errors`

- [ ] **Step 4: Commit**

```bash
git add .github/workflows/ci.yml .github/dependabot.yml
git commit -m "ci: add check, test, build, link and smoke pipeline with secret scan"
```

---

### Task 14: README and pull request

**Files:**
- Create: `README.md`

- [ ] **Step 1: Create `README.md`**

````markdown
# BrainZap!

Otevřený recept na domácí kofeinové kapsle a míchačka, která podle hmotnosti spočítá složení
směsi. Nikdy přitom nepřekročí limity EFSA: 200 mg kofeinu na dávku a 400 mg denně.

Web: https://brainzap.cybrainia.cz

> Orientační informace, nejde o lékařskou radu. Přečtěte si [Bezpečnost](src/content/pages/bezpecnost.md).

## Vývoj

Vyžaduje Node podle `.nvmrc`.

```bash
npm ci
npm run dev        # http://localhost:4321
npm run verify     # astro check + testy + build
npm run test:e2e   # smoke testy (Playwright) proti produkčnímu buildu
```

## Jak je to poskládané

| Cesta | Co obsahuje |
|---|---|
| `src/data/*.yaml` | Všechna čísla (ingredience, základy, moduly, kapsle), validovaná zod schématem v `src/data/schema.ts` |
| `src/lib/calculator/` | Výpočet směsi: čistá funkce bez UI, s unit a property testy |
| `src/components/Calculator/` | React ostrov míchačky, jediný JavaScript na webu |
| `src/content/` | Texty stránek v Markdownu, čísla si berou z `src/data` |
| `docs/superpowers/` | Specifikace a implementační plány |
| `legacy/` | Původní neověřený obsah z roku 2023, smaže se po migraci |

Každá položka v `src/data` má `status`. `draft` se smí objevit při vývoji a v preview, ale produkční
build (`BRAINZAP_REQUIRE_APPROVED=1`) s ní neprojde. `approved` vyžaduje alespoň jeden zdroj.

## Licence

Kód MIT (`LICENSE`), obsah a data CC BY-SA 4.0 (`LICENSE-CONTENT.md`).
````

- [ ] **Step 2: Final verification**

Run: `npm run verify && npm run test:e2e && git status --short`
Expected: everything passes and the working tree is clean apart from `README.md`.

- [ ] **Step 3: Commit, push and open the PR**

```bash
git add README.md
git commit -m "docs: rewrite README for the new site"
git push -u origin feature/site-calculator
gh pr create --title "feat: BrainZap static site with dose-capped mixing calculator" --body "Implements plan 1 of docs/superpowers/plans (site + calculator). Data is draft-only; production deploy is blocked by the draft gate until plan 2 approves the data."
```

Expected: the CI workflow runs green on the PR. **Do not merge without the owner's review.**

---

## Self-review against the spec

| Spec section | Covered by |
|---|---|
| 1 Informational site, no sales, no data collection, configurable domain | Tasks 2 (`BRAINZAP_SITE_URL`), 10, 11. No backend or analytics anywhere |
| 2 CZ now with i18n ready, Astro + React island | Tasks 2, 8, 9 |
| 3 Architecture and pages | Tasks 2–11. `infra/` is in Plan 3, and `legacy/` is created in Task 1 and deleted in Plan 2 |
| 4 Data model with zod validation, every number sourced | Tasks 3 and 7, plus the draft/approved decision above |
| 5 Calculation steps 1–8 and caps | Tasks 4 and 5 |
| 5.2 Reference values (55/80 kg) | Task 5 example tests (fixture). On real data: Plan 2, `dose-table` test |
| 6.1 Content migration and verification | Plan 2 |
| 6.2 Safety page, disclaimer gate, non-dismissable max warning, dilution | Tasks 9 and 11 |
| 6.3 Licences, palette, no 3D models | Tasks 1 and 10 |
| 7 Testing: examples, properties, data, UI, check, build, links, e2e, CI, gitleaks, Dependabot | Tasks 3–7, 9, 12, 13 |
| 8 Infra and deploy | Plan 3 |
