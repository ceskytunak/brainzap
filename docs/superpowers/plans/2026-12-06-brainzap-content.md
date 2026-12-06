# BrainZap Content Research & Data Approval Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use px-subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the draft seed data and the unverified 2023 texts with researched, sourced, owner-approved data and Czech prose, so that the production build (`BRAINZAP_REQUIRE_APPROVED=1`) passes.

**Architecture:** Research happens in `docs/research/`, with one note per ingredient or module, each written to a fixed template. The data goes to `src/data/*.yaml` with `status: approved` only after the owner has signed off the note. An independent Python script computes a dose table from the approved data. A Vitest test asserts that the TypeScript calculator agrees with every row, and the owner approves the table itself.

**Tech Stack:** Markdown, YAML, Python 3 + PyYAML (`uv run --with pyyaml`), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-brainzap-rework-design.md`, sections 4, 5.2, 6 and 10.

**This is plan 2 of 3.** It requires Plan 1 (`2026-12-06-brainzap-site.md`) to be merged. Plan 3 (infra) can run in parallel, but its first production deploy waits for this plan's final task.

---

## Ground rules for every task

1. **Nothing from `legacy/` is copied unverified.** The 2023 texts read like unreviewed LLM output and contain known errors:
   - matcha caffeine is overstated by more than 10×,
   - gotu kola lists brahmi's compounds,
   - the ginseng note cites an article about milk thistle.
   Treat `legacy/` as a list of topics, never as a source.
2. **Acceptable sources, in order of preference:**
   - EFSA opinions and the EU Register of nutrition and health claims,
   - EU legislation (EUR-Lex) and Czech legislation (e-Sbírka),
   - EMA HMPC herbal monographs,
   - systematic reviews or meta-analyses on PubMed,
   - manufacturer specifications (capsules only),
   - the owner's own measurements (bulk density only; see Task 3).
   Blogs, shops, Wikipedia and LLM output are **not** sources.
3. **Claims.** Prose may state only:
   - authorised EU health claims, quoted verbatim from the EU Register,
   - neutral descriptions with a citation ("studie zkoumaly…").
   No "zlepšuje paměť", no disease words.
4. **The owner approves; the agent proposes.** Every task that sets `status: approved` has an explicit owner-approval step. An agent never sets `approved` on its own judgement.
5. **Ranges, not points.** Caffeine content is recorded as the min–max range found across sources. The calculator uses the upper bound, so a wider range is safer, not worse.

All commands run from the repo root on a branch `feature/content-research`. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, omitted below for brevity.

---

### Task 1: Research protocol and note template

**Files:**
- Create: `docs/research/README.md`, `docs/research/TEMPLATE.md`

- [ ] **Step 1: Create `docs/research/README.md`**

```markdown
# Research notes

One note per ingredient or module, named after its data id
(`docs/research/ingredients/matcha.md`, `docs/research/modules/b_vitamins.md`).
Copy `TEMPLATE.md`. A data entry in `src/data/*.yaml` may become
`status: approved` only when its note has an **Owner approval** line with a date.

Ground rules (acceptable sources, claim wording, ranges) are in
`docs/superpowers/plans/2026-12-06-brainzap-content.md`, "Ground rules".
```

- [ ] **Step 2: Create `docs/research/TEMPLATE.md`**

```markdown
# <Czech name> (`<data id>`)

## Identity
- Latin / chemical name:
- Form used in BrainZap (powder, extract and its standardisation):

## Legal status (food supplements, CZ/EU)
- Vyhláška č. 58/2018 Sb.:
- EU Novel Food catalogue:
- Conclusion: allowed / not allowed / unclear (→ owner decision)

## Numbers
| Field | Value | Source |
|---|---|---|
| caffeineMgPerG.min | | |
| caffeineMgPerG.max | | |
| bulkDensityGPerMl | | measured, see measurements.md |
| mgPerServing (modules) | | |
| ulMgPerDay (modules) | | |

## Safety
- Contraindications (map to screening flags: pregnancy_or_breastfeeding, under_18, heart_or_blood_pressure, medication, ulcer_or_hyperthyroidism):
- Interactions:

## Claims we may print
- Authorised EU claims (verbatim, with register link), or "none".

## Sources
1. Title, publisher, URL, accessed YYYY-MM-DD

## Owner approval
- Approved by: — Date: —
```

- [ ] **Step 3: Commit**

```bash
git add docs/research/README.md docs/research/TEMPLATE.md
git commit -m "docs(research): add research protocol and note template"
```

---

### Task 2: Legal status of the botanicals

**Files:**
- Create: `docs/research/legal-status.md`

This settles spec §10 item 2. It must finish before any module research (Task 9).

- [ ] **Step 1: Check each plant against Czech and EU law.** Cover *Camellia sinensis* (matcha), *Paullinia cupana* (guarana), *Beta vulgaris* (beetroot), *Panax ginseng*, *Bacopa monnieri* (brahmi) and *Centella asiatica* (gotu kola).
   - Read the current consolidated text of vyhláška č. 58/2018 Sb. on e-Sbírka (https://www.e-sbirka.cz/), specifically the annex that lists plants **not** permitted in food supplements and any conditions attached to permitted ones.
   - Look each plant up in the EU Novel Food status catalogue (https://food.ec.europa.eu/safety/novel-food/novel-food-status-catalogue_en) and record its status for food supplements.

- [ ] **Step 2: Write `docs/research/legal-status.md`**

```markdown
# Legal status of BrainZap botanicals

Checked YYYY-MM-DD against vyhláška č. 58/2018 Sb. (consolidated version valid from …)
and the EU Novel Food status catalogue.

| Plant | Data id | 58/2018 Sb. | EU Novel Food | Conclusion |
|---|---|---|---|---|
| Camellia sinensis | matcha | | | |
| Paullinia cupana | guarana | | | |
| Beta vulgaris | beetroot | | | |
| Panax ginseng | panax_ginseng | | | |
| Bacopa monnieri | bacopa | | | |
| Centella asiatica | gotu_kola | | | |

## Sources
1. …
```

Fill every cell. Write "unclear" rather than guessing.

- [ ] **Step 3: Owner decision.** Present the table to the owner. For each row ask: include, exclude, or (if unclear) exclude until clarified. Record the answers under a heading `## Owner decision (YYYY-MM-DD)`. Anything excluded gets no data entry and no page.

- [ ] **Step 4: Commit**

```bash
git add docs/research/legal-status.md
git commit -m "docs(research): record legal status of botanicals and owner decision"
```

---

### Task 3: Capsules and bulk density measurements

**Files:**
- Create: `docs/research/measurements.md`
- Modify: `src/data/capsules.yaml`

Literature values for bulk density vary 2–3× between suppliers. The owner's own powders are what will actually go into the capsules, so the values are measured.

- [ ] **Step 1: Capsule volumes.** Take size 0 and size 00 volumes from a capsule manufacturer's published size chart (e.g. Lonza Capsugel). Record the chart URL. Expected values are about 0.68 ml and 0.95 ml.

- [ ] **Step 2: Measurement protocol for the owner.** Give the owner these instructions and wait for their results:

```markdown
## How to measure bulk density (each powder, 3 repeats)
1. Tare a 10 ml graduated cylinder (or a 10 ml measuring syringe with the tip cut off) on 0.01 g scales.
2. Fill it loosely with the powder to the 10 ml mark.
3. Tap it on the table 10 times, top up to 10 ml, tap 10 times again.
4. Weigh. Bulk density (g/ml) = grams / 10.
5. Repeat 3× and write down all three values. The data uses the mean, rounded to 0.01.
```

- [ ] **Step 3: Write `docs/research/measurements.md`** with the protocol above, a table (powder, supplier or product name, three readings, mean, date) and the capsule chart citation.

- [ ] **Step 4: Update `src/data/capsules.yaml`.** The `url` points at the capsule size chart from Step 1, `title` is the chart's own title, and `accessed` is today's date.

```yaml
- id: '0'
  volumeMl: 0.68
  status: approved
  sources:
    - title: <title of the size chart page>
      url: <size chart URL from Step 1>
      publisher: other
      accessed: 'YYYY-MM-DD'
- id: '00'
  volumeMl: 0.95
  status: approved
  sources:
    - title: <same chart>
      url: <same URL>
      publisher: other
      accessed: 'YYYY-MM-DD'
```

Use the volumes you actually found if they differ from 0.68 and 0.95.

- [ ] **Step 5: Verify**

Run: `npm test`
Expected: PASS. The schema rejects an approved entry without a source, so a mistake here fails loudly.

- [ ] **Step 6: Owner approval.** The owner confirms the measurements table and the capsule volumes. Record it in `measurements.md` under `## Owner approval`.

- [ ] **Step 7: Commit**

```bash
git add docs/research/measurements.md src/data/capsules.yaml
git commit -m "feat(data): approve capsule volumes and record bulk density measurements"
```

---

### Task 4: Research the base ingredients

**Files:**
- Create: `docs/research/ingredients/caffeine_anhydrous.md`, `docs/research/ingredients/matcha.md`, `docs/research/ingredients/guarana.md`, `docs/research/ingredients/beetroot.md`
- Modify: `src/data/ingredients.yaml`

Do the steps below once per ingredient. Tick the matching box only when its note is owner-approved and its YAML entry is `approved`:

- [ ] `caffeine_anhydrous`: purity range from the European Pharmacopoeia monograph for caffeine. FDA's powdered caffeine warning goes in its Safety section.
- [ ] `matcha`: caffeine mg/g range from published analyses of matcha powders. The 2023 note's "0.35–0.7" per gram is wrong.
- [ ] `guarana`: caffeine mg/g range for guarana **seed powder**, not extract.
- [ ] `beetroot`: filler only. It needs no caffeine data, but its legal status and any safety note (e.g. beeturia, oxalate) still go in.

Per ingredient:

- [ ] **Step 1: Write the note** from `TEMPLATE.md`. At least two independent sources for every caffeine range.

- [ ] **Step 2: Present the note to the owner** and record their approval line.

- [ ] **Step 3: Write or update the entry in `src/data/ingredients.yaml`.** Use this exact shape. The `caffeineMgPerG` block is only present for caffeine sources. Every numeric field comes from the approved note:

```yaml
- id: matcha
  name: { cs: Matcha }
  role: caffeine_source
  caffeineMgPerG: { min: <min from note>, max: <max from note> }
  bulkDensityGPerMl: <mean from measurements.md>
  status: approved
  sources:
    - title: <source 1 title>
      url: <source 1 URL>
      publisher: <EFSA|EU|EMA|PubMed|CZ|other>
      accessed: 'YYYY-MM-DD'
    - title: <source 2 title>
      url: <source 2 URL>
      publisher: <…>
      accessed: 'YYYY-MM-DD'
```

- [ ] **Step 4: Verify**

Run: `npm test`
Expected: PASS. `published.property.test.ts` re-checks all safety invariants on the new numbers.

- [ ] **Step 5: Commit, one per ingredient**

```bash
git add docs/research/ingredients/<id>.md src/data/ingredients.yaml
git commit -m "feat(data): approve <id> with sourced caffeine range and measured density"
```

---

### Task 5: Base caffeine shares and the dose table

**Files:**
- Create: `docs/research/bases.md`, `docs/research/dose_table.py`, `docs/research/dose-table.md`, `src/data/doseTable.test.ts`
- Modify: `src/data/bases.yaml`

Physical constraint found while planning: matcha (~20–35 mg/g) and guarana (~25–60 mg/g) are weak caffeine sources. Every 10 % of caffeine taken from matcha at a 200 mg dose costs about 0.6 g of powder, roughly 1.6 ml. Realistic shares are about 0.90 anhydrous, 0.05 matcha and 0.05 guarana, which matches the 2023 *Easy* recipe (130 mg caffeine + 300 mg matcha + 170 mg guarana). The point of matcha and guarana here is flavour, L-theanine and a slower tail, not volume of caffeine.

- [ ] **Step 1: Propose shares in `docs/research/bases.md`.** For the base `easy`, show:
   - the proposed `caffeineShare`,
   - the capsule count it implies at 80 kg / max / 00 (computed in Step 3),
   - why each source is there.
   Offer the owner at most two alternatives.

- [ ] **Step 2: Owner chooses.** Record the choice and date in `bases.md`. Update `src/data/bases.yaml` with the chosen shares, `status: approved`, and `sources` pointing at `bases.md` on GitHub (`https://github.com/ceskytunak/brainzap/blob/main/docs/research/bases.md`, publisher `other`).

- [ ] **Step 3: Create the independent dose-table script `docs/research/dose_table.py`.** It is written from the spec in Python, not ported from the TypeScript, so the test in Step 6 compares two independent derivations.

```text
#!/usr/bin/env python3
"""Independent dose table for the BrainZap published data.

Deliberately NOT a port of src/lib/calculator: it is written from the spec
(section 5.1) in a different language, so that src/data/doseTable.test.ts
compares two independent derivations. Reads src/data/*.yaml and prints the
markdown table that goes into docs/research/dose-table.md.

Usage: uv run --with pyyaml docs/research/dose_table.py > /tmp/rows.md
"""
import math
import pathlib

import yaml

DATA = pathlib.Path(__file__).resolve().parents[2] / "src" / "data"
MG_PER_KG = {"light": 1.0, "balanced": 1.75, "max": 3.0}   # spec 5.1 step 3
TOLERANCE = {"low": 0.7, "normal": 1.0}
SINGLE_DOSE_CAP_MG = 200                                    # EFSA 2015
FILL_FACTOR = 0.9

WEIGHTS = [45, 55, 70, 80, 100]
CASES = [(m, t) for m in ("light", "balanced", "max") for t in ("normal", "low")]


def load(name):
    return yaml.safe_load((DATA / f"{name}.yaml").read_text(encoding="utf-8"))


def main():
    ingredients = {i["id"]: i for i in load("ingredients")}
    base = load("bases")[0]
    capsules = {c["id"]: c for c in load("capsules")}

    print("| weightKg | mode | tolerance | capsuleSize | caffeineTargetMg | caffeineMinMg | capsulesPerServing |")
    print("|---|---|---|---|---|---|---|")
    for capsule_id in ("00", "0"):
        capacity_ml = capsules[capsule_id]["volumeMl"] * FILL_FACTOR
        for weight in WEIGHTS:
            for mode, tolerance in CASES:
                target = min(MG_PER_KG[mode] * weight * TOLERANCE[tolerance], SINGLE_DOSE_CAP_MG)
                caffeine_min = 0.0
                volume_ml = 0.0
                for share in base["caffeineShare"]:
                    ing = ingredients[share["ingredient"]]
                    grams = target * share["share"] / ing["caffeineMgPerG"]["max"]
                    caffeine_min += grams * ing["caffeineMgPerG"]["min"]
                    volume_ml += grams / ing["bulkDensityGPerMl"]
                capsules_needed = max(1, math.ceil(volume_ml / capacity_ml - 1e-9))
                if capsules_needed > 3:
                    continue  # unfeasible rows are covered by unit tests, not by this table
                print(f"| {weight} | {mode} | {tolerance} | {capsule_id} | {target:.2f} | {caffeine_min:.2f} | {capsules_needed} |")


if __name__ == "__main__":
    main()
```

- [ ] **Step 4: Generate the table**

```bash
{
  printf '# Dose table\n\nGenerated by docs/research/dose_table.py from the approved data on YYYY-MM-DD.\nApproved by the owner on: —\n\n'
  uv run -q --with pyyaml docs/research/dose_table.py
} > docs/research/dose-table.md
```

Expected: a markdown table with up to 60 rows (5 weights × 6 mode/tolerance pairs × 2 capsule sizes; rows needing more than 3 capsules are omitted).

- [ ] **Step 5: Owner review of the table.** The owner checks a handful of rows for plausibility, especially 55 kg and 80 kg against spec §5.2 (55 kg: 55 / 96 / 165 mg; 80 kg: 80 / 140 / 200 mg at normal tolerance). They also check that the capsule counts are acceptable. Record the approval date in the table header line.

- [ ] **Step 6: Add the agreement test `src/data/doseTable.test.ts`**

```ts
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { calculate, type CapsuleSizeId, type Mode, type Tolerance } from '../lib/calculator';
import { dataset } from './load';

/*
 * docs/research/dose-table.md holds doses computed by hand (independently of
 * this code) and approved by the project owner. The calculator must agree
 * with every row on the published data. Rows are markdown table lines:
 * | weightKg | mode | tolerance | capsuleSize | caffeineTargetMg | caffeineMinMg | capsulesPerServing |
 */
const TABLE = resolve(process.cwd(), 'docs/research/dose-table.md');

interface Row {
  weightKg: number;
  mode: Mode;
  tolerance: Tolerance;
  capsuleSize: CapsuleSizeId;
  caffeineTargetMg: number;
  caffeineMinMg: number;
  capsulesPerServing: number;
}

function readRows(): Row[] {
  return readFileSync(TABLE, 'utf8')
    .split('\n')
    .filter((line) => /^\|\s*\d/.test(line))
    .map((line) => {
      const [weightKg, mode, tolerance, capsuleSize, target, min, capsules] = line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim());
      return {
        weightKg: Number(weightKg),
        mode: mode as Mode,
        tolerance: tolerance as Tolerance,
        capsuleSize: capsuleSize as CapsuleSizeId,
        caffeineTargetMg: Number(target),
        caffeineMinMg: Number(min),
        capsulesPerServing: Number(capsules),
      };
    });
}

const rows = readRows();
const baseId = dataset.bases[0]!.id;

describe('published doses match the approved hand-computed table', () => {
  test('the table is not empty', () => expect(rows.length).toBeGreaterThan(0));

  test.each(rows)('$weightKg kg, $mode, $tolerance, capsule $capsuleSize', (row) => {
    const outcome = calculate(
      { weightKg: row.weightKg, mode: row.mode, tolerance: row.tolerance, screening: [], baseId, moduleIds: [], capsuleSize: row.capsuleSize, batchServings: 60 },
      dataset,
    );
    if (outcome.kind !== 'ok') throw new Error(`expected ok, got ${outcome.kind}`);
    expect(outcome.result.caffeineTargetMg).toBeCloseTo(row.caffeineTargetMg, 1);
    expect(outcome.result.caffeinePerServingMg.min).toBeCloseTo(row.caffeineMinMg, 1);
    expect(outcome.result.capsulesPerServing).toBe(row.capsulesPerServing);
  });
});
```

- [ ] **Step 7: Run it**

Run: `npx vitest run src/data/doseTable.test.ts`
Expected: PASS. Row count + 1 tests.

- [ ] **Step 8: Prove it can fail.** In `docs/research/dose-table.md`, change one row's `capsulesPerServing` by +1 and rerun. Expected: 1 failed. Revert.

- [ ] **Step 9: Commit**

```bash
git add docs/research/bases.md docs/research/dose_table.py docs/research/dose-table.md src/data/bases.yaml src/data/doseTable.test.ts
git commit -m "feat(data): approve base caffeine shares with independently computed dose table"
```

---

### Task 6: Safety page citations

**Files:**
- Modify: `src/content/pages/bezpecnost.md`
- Create: `docs/research/safety.md`

- [ ] **Step 1: Verify every factual sentence** on the safety page and record its source in `docs/research/safety.md`. That covers:
   - the EFSA 200/400/200 mg limits,
   - the "teaspoon ≈ 3 200 mg" figure, from the FDA's warning on pure powdered caffeine,
   - the overdose symptoms,
   - 155 as the emergency number,
   - the Toxikologické informační středisko number 224 919 293, from the TIS website.

- [ ] **Step 2: Add the missing citations** to `bezpecnost.md` as inline links, in the same style as the existing EFSA link. Correct any sentence whose source disagrees with it.

- [ ] **Step 3: Owner approval** of the page text, recorded in `safety.md`.

- [ ] **Step 4: Verify**

Run: `npm run build`
Expected: builds. Draft data elsewhere may still show the banner.

- [ ] **Step 5: Commit**

```bash
git add docs/research/safety.md src/content/pages/bezpecnost.md
git commit -m "docs(content): source every safety statement"
```

---

### Task 7: Ingredient pages

**Files:**
- Modify: `src/content/ingredients/kofein-bezvody.md`, `src/content/ingredients/cervena-repa.md`
- Create: `src/content/ingredients/matcha.md`, `src/content/ingredients/guarana.md`

- [ ] **Step 1: Write each page from its approved research note only.** Frontmatter is `dataId` (the YAML id) and `summary` (one sentence). The body:
   - says what the ingredient is,
   - says why it is in the blend,
   - gives authorised claims (verbatim) or neutral cited statements,
   - adds the safety notes.
   **No numbers in prose.** The page template prints the caffeine range and the sources from the data.

- [ ] **Step 2: Build and look**

Run: `npm run build && npx astro preview --ignore-lock`
Open `/ingredience` and every detail page. Expected: each shows its caffeine range (sources only) and a "Zdroje" list.

- [ ] **Step 3: Owner approval** of the four pages.

- [ ] **Step 4: Commit**

```bash
git add src/content/ingredients
git commit -m "docs(content): write ingredient pages from approved research"
```

---

### Task 8: Review the how-to and about pages

**Files:**
- Modify: `src/content/pages/jak-plnit-kapsle.md`, `src/content/pages/o-projektu.md`

- [ ] **Step 1: Check `jak-plnit-kapsle.md`** against the approved base. If the chosen base has no matcha, the geometric-dilution step must name the base's lowest-potency powder instead. Check the 6-month storage claim, citing a source or softening it to "doporučujeme spotřebovat do 6 měsíců". Check that the ±10 % weight check matches the measured densities.

- [ ] **Step 2: Owner approval** of both pages.

- [ ] **Step 3: Commit**

```bash
git add src/content/pages
git commit -m "docs(content): align how-to and about pages with approved data"
```

---

### Task 9: Modules (only those the owner included in Task 2)

**Files (per included module):**
- Create: `docs/research/modules/<id>.md`, `docs/research/ingredients/<active id>.md`, `src/content/modules/<id>.md`
- Modify: `src/data/modules.yaml`, `src/data/ingredients.yaml`

Candidates and their starting points:

- [ ] `b_vitamins`: vitamin B6, with UL 12 mg/day (EFSA 2023), plus nicotinamide (B3) and B12. Use the NRV and the authorised B-vitamin claims from Regulation (EU) 432/2012.
- [ ] `ginseng`: *Panax ginseng* root. Dose from the EMA HMPC monograph. Interaction with anticoagulants → `medication`.
- [ ] `bacopa`: only if legal. Dose from systematic reviews. Thyroid and medication interactions.
- [ ] `gotu_kola`: only if legal. Liver safety signals → check the HMPC assessment.

Per module:

- [ ] **Step 1: Research notes** for the module and each of its active ingredients, from `TEMPLATE.md`. The `mgPerServing` must be a single serving's dose. If a source gives a daily dose, divide by the maximum servings per day and state that in the note.

- [ ] **Step 2: Measure bulk density** of each active powder (Task 3 protocol) and add it to `measurements.md`.

- [ ] **Step 3: Owner approval** of the notes.

- [ ] **Step 4: Data.** Add the active ingredient(s) to `ingredients.yaml` (`role: module_active`) and the module to `modules.yaml`:

```yaml
- id: b_vitamins
  name: { cs: B-vitaminy }
  ingredients:
    - { ingredient: vitamin_b6, mgPerServing: <from note>, ulMgPerDay: <EFSA UL from note> }
  contraindications: []
  status: approved
  sources:
    - title: <…>
      url: <…>
      publisher: EFSA
      accessed: 'YYYY-MM-DD'
```

- [ ] **Step 5: Module page `src/content/modules/<id>.md`**, with frontmatter `dataId` and `summary` and a body written to the same rules as Task 7.

- [ ] **Step 6: Verify**

Run: `npm test && npm run build`
Expected: PASS. The property suite now also explores this module, and `/moduly` lists it.

- [ ] **Step 7: Check that the module fits.** Run the calculator in the browser at 80 kg / max / 00 with the module ticked. If it reports "nevejde do 3 kapslí", tell the owner. The module dose or the module itself may need to change.

- [ ] **Step 8: Commit, one per module**

```bash
git add docs/research src/data src/content/modules
git commit -m "feat(data): approve <id> module"
```

---

### Task 10: Remove legacy content and pass the production gate

**Files:**
- Delete: `legacy/`
- Modify: `README.md` (remove the `legacy/` row)

- [ ] **Step 1: Confirm nothing in `legacy/` is still needed.** Every topic in it is either covered by an approved note or deliberately dropped. Note the dropped ones in `docs/research/README.md` under `## Dropped from the 2023 content`. Candidates: the recipes Evo, Gotu, Brahmi and Light as named recipes, which the base + module model replaces, and the WHO DDD table, which is replaced by NRV/UL.

- [ ] **Step 2: Delete**

```bash
git rm -r legacy
```

Remove the `legacy/` row from the README table.

- [ ] **Step 3: Production gate**

Run: `BRAINZAP_REQUIRE_APPROVED=1 npm run build; echo "exit=$?"`
Expected: `exit=0`, and no draft banner in `dist/index.html`:
`grep -c draft-banner dist/index.html` → `0`

- [ ] **Step 4: Full verification**

Run: `npm run verify && npm run test:e2e`
Expected: all green.

- [ ] **Step 5: Commit, push, PR**

```bash
git add -A
git commit -m "chore: remove legacy content; all published data approved"
git push -u origin feature/content-research
gh pr create --title "feat(content): researched and approved BrainZap data and texts" --body "Implements plan 2. Production gate passes (BRAINZAP_REQUIRE_APPROVED=1)."
```

---

## Self-review against the spec

| Spec item | Task |
|---|---|
| 4: every number sourced; DDD replaced by NRV/UL | 3, 4, 9, 10 |
| 5.2: reference values approved by the owner | 5 |
| 6.1: migration from legacy, no unverified copy, legal check of gotu kola and brahmi | 2, 4, 7, 9, 10 |
| 6.2: safety page with sources | 6 |
| 10.1: base shares and module doses approved by the owner | 5, 9 |
| 10.2: legal status of gotu kola and brahmi | 2 |
