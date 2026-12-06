# BrainZap Label, Safety Citations and Densities: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: px-subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:**
- Implement spec §13 (a live, printable label for the home-made blend).
- Add the regulatory citations to the safety page.
- Apply the owner's density decision.

**Branch:** `feature/label`, based on `feature/content-research` (PR #6). Rebase it onto `main` after PR #6 merges.

**Execution:** model approach **B**. Every implementer uses the most capable model, because the UI and the safety wording need judgment. Reviewers do too.

**Sources** (read before any task):
- spec §13: `docs/superpowers/specs/2026-12-06-brainzap-rework-design.md`
- `docs/research/label-and-warnings.md`: texts and legal bases
- `docs/research/bulk-density.md`: values and owner decision

## Decisions

1. **No designation.** The label does not say "doplněk stravy" (owner, spec §13.2).
2. **Header**: „Domácí kofeinová směs – není určeno k prodeji ani předání“.
3. **Caffeine line**, verbatim from 1169/2011 Annex III 4.2: „obsahuje kofein – není vhodné pro děti a těhotné ženy“. Followed by „(kofein {mg} mg v 1 dávce = {n} kapsle)“.
4. **Every warning text lives in `warnings.yaml`.** Each carries `sources` and a `kind`:
   - `regulatory`: the verbatim legal text;
   - `implementing`: our wording, implementing a legal requirement that has no fixed text;
   - `monograph`: our translation of a monograph.

   The kind is not printed on the label. It is kept for the owner's review.
5. **Ingredient order.** The label's composition line lists ingredients in descending order of weight (1169/2011 Art. 9(1)(b), customary practice).

---

### Task 1: Densities (data only)

**Files:** `src/data/ingredients.yaml`; the fixture stays unchanged.

- [ ] Set `bulkDensityGPerMl` to `caffeine_anhydrous` 0.29 and `beetroot` 0.50. `panax_ginseng` stays at 0.45. Add a source entry to each, citing `docs/research/bulk-density.md` in the repo's existing source format.
- [ ] Verify:
  - `npx vitest run`: the published-data properties pass.
  - `npm run build`.
  - In a small script or test, confirm that the published default base fits in ≤ 3 size-00 capsules for weights 40–150 kg in every mode. If it does not, STOP and report.
- [ ] Commit: `feat(data): mid-range published bulk densities (owner decision)`.

### Task 2: Warnings data

**Files:** `src/data/warnings.yaml` (new), `src/data/schema.ts`, `src/data/schema.test.ts`, the loader that builds the dataset, and the fixture.

- [ ] Schema `warningSchema`, a strictObject with these fields:
  - `id`
  - `scope`: `'general' | 'caffeine' | 'storage'`, or `{ ingredient: id }`, or `{ module: id }`
  - `kind`: `'regulatory' | 'implementing' | 'monograph'`
  - `text: { cs }`
  - `order: number`
  - `status`
  - `sources` (as elsewhere)

  Rules:
  - Dataset refinements: unique ids, and every referenced ingredient or module exists.
  - `listDrafts` includes warnings, so the production gate refuses drafts.
- [ ] Seed `warnings.yaml` as `draft`. Use these texts, verbatim from research section (c):

| id | scope | kind | cs |
|---|---|---|---|
| caffeine_statement | caffeine | regulatory | obsahuje kofein – není vhodné pro děti a těhotné ženy |
| dose_not_exceed | general | implementing | Nepřekračujte doporučené denní dávkování. |
| not_substitute | general | implementing | Doplňky stravy nejsou náhradou pestré stravy. |
| keep_from_children | storage | implementing | Ukládejte mimo dosah dětí. |
| under_18 | general | monograph | Nevhodné pro osoby mladší 18 let. |
| breastfeeding | general | monograph | Nevhodné pro kojící ženy. |
| heart_ulcer_thyroid | general | monograph | Nevhodné při onemocnění srdce a cév, např. vysokém krevním tlaku nebo poruchách srdečního rytmu, při vředové chorobě žaludku nebo dvanáctníku a při zvýšené činnosti štítné žlázy. |
| medication | general | monograph | Užíváte-li léky, poraďte se před užitím s lékařem nebo lékárníkem. |
| hypersensitivity | general | monograph | Nepoužívejte při přecitlivělosti na kteroukoli složku. |
| bedtime | general | monograph | Neužívejte před spaním. |
| daily_caffeine | general | implementing | Do denního příjmu kofeinu se počítá i káva, čaj, kola a energetické nápoje. Zdraví dospělí: nejvýše 200 mg najednou a 400 mg za den ze všech zdrojů (EFSA 2015). |
| ginseng_diabetes | ingredient:panax_ginseng | monograph | Diabetici by se měli před užitím poradit s lékařem; ženšen může mírně snižovat hladinu cukru v krvi. |
| ginseng_duration | ingredient:panax_ginseng | monograph | Neužívejte déle než 3 měsíce v kuse. |
| storage | storage | implementing | Skladujte v suchu a chladu, v uzavřené nádobě. |
| home_made | general | implementing | Připraveno doma pro vlastní potřebu. Není určeno k prodeji ani předání. |

  Sources come from the research file's citation list. Use full citations with URLs, the same shape as the other YAML sources.
- [ ] Tests: schema accept and reject, the gate lists `warning:<id>`, and an unknown scope id is rejected.
- [ ] Commit: `feat(data): sourced label warnings`.

### Task 3: `buildLabel` (pure)

**Files:** `src/lib/label/buildLabel.ts` and `buildLabel.test.ts` (new), and a `labelProperties` addition to the property tests.

- [ ] Signature: `buildLabel(input, result: CalculatorResult, data: Dataset): LabelModel`. `LabelModel` has these fields:
  - `header`
  - `caffeineStatement`: the text plus `caffeineMgPerServing` and `capsulesPerServing`
  - `composition`: names in descending order of the per-serving mass, followed by the capsule shell „tobolka“
  - `perServing`: rows of `{ ingredientId, name, mg, rootEquivalentMg?, extractRatio? }`, and caffeine total mg (the per-serving maximum)
  - `dosage`: `servingsPerDay`, `capsulesPerServing`, `capsulesPerDay`
  - `labelValues`: echo plus the accuracy sentence
  - `warnings`: texts in `order`. All `general`, `caffeine` and `storage` warnings always appear. `ingredient` and `module` warnings appear only when that ingredient or module is in the blend.
  - `writeIns`: [„Vyrobeno dne“, „Spotřebujte do“]

  The function has no React, no DOM and no clock.
- [ ] Unit tests:
  - The default fixture blend has the expected rows and order.
  - Ginseng warnings are present only for a base with ginseng.
  - All general warnings are always present.
  - The extract line reads „ženšen, extrakt 4:1 – 100 mg, odpovídá 400 mg sušeného kořene“.
  - No text contains a health claim. Check a small denylist: „soustředění“, „energie“, „výkon“, „únav“, „paměť“.
- [ ] Property, in the existing suite: for every `ok` result, every label number equals the corresponding result number, and caffeine ≤ 200.
- [ ] Commit: `feat(label): build the blend label from a calculator result`.

### Task 4: Live label panel and print

**Files:** `src/components/Calculator/LabelPreview.tsx` (new), `Calculator.tsx` and/or `CalculatorForm.tsx`, CSS, `ui.ts` and tests.

- [ ] Live behaviour:
  - The form reports its current input upward on every change, alongside its existing `onEdit`.
  - `Calculator` derives `liveOutcome = acknowledged ? calculate(currentInput, dataset) : null`, memoised.
  - The panel renders `buildLabel` only when `liveOutcome.kind === 'ok'`. Otherwise it shows „Vyplňte formulář a štítek se objeví zde.“
  - It has no aria-live.
  - The existing result section, button, focus and clear-on-edit stay exactly as they are.
  - If any field is not yet a valid number, the input the form sends must make `calculate` return `invalid`. Reuse the form's parsing.
- [ ] Layout:
  - Two columns at ≥ 900 px, with the panel sticky beside the form.
  - One column below that, with the panel under the form and above the result.
  - The label looks like a sticker: a bordered box with a compact type scale.
- [ ] Print:
  - Button „Vytisknout štítek“ calls `window.print()`. It is shown only when a label exists.
  - In `@media print`, hide everything except the label, sized for A6 (105×148 mm) using `@page { size: A6; margin: 6mm }`.
  - No new scripts or inline styles. Check CSP with `npm run csp:hashes`; the hashes must be unchanged.
- [ ] Tests:
  - Component:
    - The placeholder shows before any valid input.
    - The label appears while typing a valid weight, before submit.
    - The label disappears when the weight becomes invalid or a screening flag is ticked.
    - The label never shows a different dose from the one a subsequent submit shows.
    - `window.print` is called (mock it).
  - e2e: type a weight, choose ginseng powder, and see the label with the caffeine line and the ginseng warnings. Emulate print media and assert the label is visible and the form is hidden.
- [ ] Commit: `feat(calculator-ui): live printable blend label`.

### Task 5: Safety page citations

**Files:** `src/content/pages/bezpecnost.md`.

- [ ] Add a „Zdroje“ section with references 1–8 from research section (d), as proper Czech citations with links.
- [ ] Under „Komu směs nepatří“ / the ginseng text, add:
  - the 3-month limit;
  - the diabetes line (WHO).
- [ ] Add the 1169/2011 4.2 statement.
- [ ] Add a short paragraph: home preparation for one's own use falls outside the food-supplement rules (SZPI 2017, 178/2002 Art. 1(3)), and giving capsules to others, even for free, may count as placing on the market (178/2002 Art. 3(8)).
- [ ] Verify the link check, which is part of `npm run verify`.
- [ ] Commit: `docs(safety): regulatory citations, ginseng duration and diabetes`.

### Task 6: Verify and PR

- [ ] Run:
  - `npm run verify`
  - `npm run test:e2e`
  - `BRAINZAP_REQUIRE_APPROVED=1 npm run build`, which must exit 1 and list warnings too
  - a CSP hash check
- [ ] Final review by the most capable model.
- [ ] Push and open a PR. Its base is `main` once PR #6 is merged, otherwise `feature/content-research`.
