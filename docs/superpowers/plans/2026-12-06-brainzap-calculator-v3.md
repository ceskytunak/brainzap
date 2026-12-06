# BrainZap Calculator v3: Fixed Recipe per 00 Capsule

> **For agentic workers:** REQUIRED SUB-SKILL: px-subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Implement spec §14. One serving is one 00 capsule holding 600 mg. The base is the owner's recipe. The modes set what fraction of the capsule the active mix fills, and beetroot fills the rest. Weight and tolerance act only as a safety check.

**Kept unchanged:**
- snapshot validation, label values (§12.2, §12.6), form choice (§12.5), screening, the draft gate, the label (§13) and CSP.
- Every safety cap: 200 mg per serving, 3 mg/kg × tolerance per serving, 400 mg per day, and the ULs.

**Branch:** `feature/label`, which already carries the label work. Approach **B**: the most capable model for every implementer and reviewer.

**Ground truth:** spec §14.4 has hand-computed values from Python. If the implementation disagrees with them, the implementation is wrong.

## Decisions

1. **New `base.recipe`.** It replaces `caffeineShare` and `fixedActives` with `recipe: { ingredient, mg, ulMgPerDay? }[]`. Each `mg` is the reference amount in the ingredient's default form.
   - Roles stay the same: `caffeine_source`, `module_active` (used for ginseng and the vitamins) and `filler`.
   - The base keeps its `filler`.
   - `extractRatioOverride` and `formChoiceRequired` now apply to recipe entries, instead of `fixedActives`.
2. **Capsule fill.** `capsuleSchema` gains `fillMg` and keeps `volumeMl` for information. The published data has only `00` (`fillMg: 600`).
3. **Mode constant.** `MODE_ACTIVE_FRACTION = { max: 1, balanced: 0.8, light: 0.5 }` replaces `MG_PER_KG` as the mode meaning. `TOLERANCE_FACTOR` stays (low 0.7).
4. **Algorithm**, per serving:
   1. `s = fillMg / Σ recipe.mg`.
   2. Each recipe entry's dose: `dose = recipe.mg × s × fraction`. This is mg in the default form. For caffeine sources it means the caffeine dose is `dose × defaultMaxContent`.
   3. Physical mass:
      - caffeine source: `caffeineDose / effectiveMaxContent`, where effective content follows §12.6;
      - ginseng: `dose / extractRatio`;
      - every other entry: `dose`.
   4. `filler = fillMg − Σ mass`. It is never negative; with default forms it is 0 in max mode.
   5. Caffeine max/min per serving uses the effective max/min content.
   6. Check: caffeine max ≤ 200 mg and ≤ 3 × tolerance × kg. If either fails, the outcome is `{ kind: 'mode_too_strong', strongestAllowed: Mode | null }`.
   7. `maxServingsPerDay = min(3, ⌊400/caffeineMax⌋, ⌊UL/dose⌋ for each entry with a UL)`. A ginseng dose counts in root equivalent.
5. **Warnings.** Under 60 kg, add a new warning `light_recommended` unless the mode is `light`. Keep `daily_limit_low`.
6. **Modules are not offered in v3.**
   - `validate` rejects a non-empty `moduleIds` with `{ field: 'moduleIds', code: 'unknown_id' }`.
   - The UI hides the module section, and the published `modules.yaml` stays empty.
   - The schema and the /moduly page stay.
   - Module warnings and module code paths in `buildLabel` and `calculate` are removed if they become dead.
7. **Removed concepts:**
   - `HIGH_POTENCY` / the `geometric_dilution` warning (no longer meaningful). Remove them with their tests.
   - The `too_many_capsules` outcome. Its job is replaced by `mode_too_strong` and by filler ≥ 0, which always holds.
8. **Result shape.**
   - `capsulesPerServing` is always 1.
   - `perServing` lists every recipe entry and the filler.
   - `fixedActives` becomes `recipeActives`: for ginseng, `{ ingredientId, mg, rootEquivalentMg, extractRatio }`.
   - Batch amounts are `batchServings × mass`, with the floor rounding unchanged.

---

### Task 1: Schema, fixture and data (v3 shape)

- [ ] Schema:
  - Add `base.recipe` (entries unique, at least one `caffeine_source`, all mg > 0) and `capsule.fillMg`.
  - Remove `caffeineShare` and `fixedActives`.
  - Rewrite the refinements that referred to them: `extractRatioOverride` is only for recipe ingredients; `formChoiceRequired` needs bounds; a recipe entry whose ingredient has `formChoiceRequired` needs `ulMgPerDay`.
  - Remove the rule "a fixed active may not be in a module", or adapt it to recipe ingredients.
  - Remove the G6 rule (active never 0 in a batch) or adapt it to recipe × light fraction × min batch.
- [ ] Fixture `src/lib/calculator/__fixtures__/dataset.ts`:
  - Rewrite the default base to the §14 recipe, with the §14.4 content ranges and ULs: ginseng root 2000, B6 12, nicotinamide 900.
  - Add a capsule `00` with `fillMg` 600.
  - Keep the variants (guarana form choice, binding ULs), adapted.
  - The fixture may be `approved`.
- [ ] Published data:
  - `ingredients.yaml`: add `matcha` and `guarana` with the sourced ranges from docs/research, plus `nicotinamide`, `vitamin_b6` and `vitamin_b12`. All new entries are `draft` and have sources: EFSA ULs, B6 2023, nicotinamide SCF 2002.
  - `bases.yaml`: easy = the §14 recipe.
  - `capsules.yaml`: only `00`, `volumeMl: 0.91`, `fillMg: 600`, `draft`.
  - Densities stay in the YAML, now informational only.
- [ ] Commit: `feat(data): v3 recipe-per-capsule schema and data`. Tests may be red at this commit only if Task 2 lands in the same unit; prefer keeping them green.

### Task 2: `calculate` and `validate` v3

- [ ] Rewrite `calculate.ts` to Decisions 4–8. Keep the snapshot, the final guard and `floorTo`.
- [ ] Rewrite `calculate.test.ts`:
  - **Pin the §14.4 table exactly.** For each mode, at 80 kg with normal tolerance and default forms, check every mass to 3 decimals, filler, caffeine min/max and servings per day.
  - **Mode and weight checks:**
    - max at 38 kg normal → `mode_too_strong`, strongestAllowed `balanced`. The minimum weight is 40, so use the low-tolerance threshold instead: max at 50 kg low → too strong; balanced at 50 kg low → ok.
    - light at 40 kg low → ok.
    - Under 60 kg → the warning.
  - **Label values:**
    - caffeine 95 % → the anhydrous mass is 94.636 × 1.015 / 0.95, the caffeine is unchanged and the filler grows;
    - ginseng 4:1 → mass 141.954 / 4, and the filler grows by the difference;
    - guarana 30 % extract → the mass shrinks and the caffeine is unchanged.
  - **ULs:** a binding-UL variant limits servings.
- [ ] `validate`: reject a non-empty `moduleIds`, and remove the capsule checks that no longer apply.
- [ ] Commit: `feat(calculator): v3 fixed recipe per 00 capsule`.

### Task 3: Safety properties v3

- [ ] Rewrite `safetyProperties.ts` for v3. Properties:
  1. caffeine max ≤ 200, ≤ 3 × tol × kg, and × servings per day ≤ 400;
  2. every UL holds, per serving × servings, and in the batch after rounding;
  3. Σ masses + filler = fillMg within 1e-9, and filler ≥ 0;
  4. a label value never raises any active dose: the dose with an override is ≤ the dose without;
  5. the form choice is missing → invalid; an unknown extract → never ok;
  6. modes are monotone: light ≤ balanced ≤ max caffeine;
  7. `mode_too_strong` exactly when the caps would be exceeded;
  8. the label numbers equal the result numbers.
- [ ] Run three mutation checks, each reverted afterwards: drop the tolerance factor, drop the UL loop, and let an override raise the dose. Every mutation must be caught.
- [ ] Commit: `test(calculator): v3 safety properties`.

### Task 4: UI and label v3

- [ ] Form:
  - Mode radios with descriptions: max „plná kapsle, bez řepy“, balanced „20 % řepy“, light „50 % řepy“.
  - No capsule-size select when only one capsule exists. It is already hidden for a single base; do the same for capsules.
  - No module section.
- [ ] Outcome:
  - Show `mode_too_strong` with the strongest allowed mode, or blocked.
  - Show the under-60 recommendation.
  - Show the result as „1 kapsle, nejvýše N× denně“.
- [ ] `buildLabel`: dosage text „1 kapsle v 1 dávce, nejvýše N× denně“; ingredients in descending mass order (B12 in µg, if it shows); ginseng rows as before.
- [ ] Update every component and e2e test.
- [ ] Check that the CSP hashes are unchanged.
- [ ] Commit: `feat(calculator-ui): v3 modes as beetroot share, one capsule per serving`.

### Task 5: Content and docs

- [ ] `src/content/pages/jak-plnit-kapsle.md`, `o-projektu.md`, `bezpecnost.md` and README: update the explanations of modes, capsules and servings. Use Czech for lay readers, and no health claims.
- [ ] Commit: `docs: explain the v3 recipe model`.

### Task 6: Verify, review, PR

- [ ] Run `npm run verify` and `npm run test:e2e`. Check that `BRAINZAP_REQUIRE_APPROVED=1 npm run build` exits 1.
- [ ] Final review by the most capable model.
- [ ] Push and open a PR against `main`.


---

## Amendment (2026-12-06, owner): automatic continuous reduction

This replaces the outcomes `mode_too_strong` and `unfeasible/capsule_overflow`. Spec §14.3 is updated.

- `f = min(MODE_ACTIVE_FRACTION[mode], fillMg / M1, cap / C1)`, where:
  - M1 is the total active mass at f = 1 with the effective label values;
  - C1 is caffeine max at f = 1;
  - `cap = min(200, 3 × tol × kg)`.
- Every active mass and dose is the f = 1 value × f, and filler = fillMg − f·M1.
- The result gains `activeFraction`, `requestedFraction` and `reductionReasons: ('caffeine_cap' | 'capsule_fill')[]`, plus a warning `fraction_reduced`. When reduced, it also reports `suggestedMode`: the strongest predefined mode whose fraction ≤ f, or null.
- Pinned examples:
  - Default forms, 80 kg, normal, max → no reduction (the §14.4 table).
  - Default forms, 50 kg, low tolerance, max: cap = 105 mg, f = 105 / 114.222 = 0.91926. Caffeine max = 105.000 mg; filler = 600 × (1 − 0.91926) = 48.44 mg; reason caffeine_cap; suggestedMode balanced.
  - Caffeine label value 95 %, 80 kg, normal, max:
    - M1 = 600 − 94.637 + 94.637 × 1.015 / 0.95 = 606.475;
    - f = 600 / 606.475 = 0.98932;
    - anhydrous mass = 101.112 × f = 100.032; filler 0; reason capsule_fill;
    - caffeine max = f × (C1 at 95 %), where C1 = 94.637 × 1.015 [unchanged caffeine] + matcha + guarana = 114.222, so ≈ 113.002.
- Properties:
  - f ≤ the requested fraction;
  - f is maximal: f + 1e-6 would violate a cap or the fill unless f equals the requested fraction;
  - every cap holds;
  - filler ≥ 0.
