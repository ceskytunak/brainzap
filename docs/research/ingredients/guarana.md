# Guarana (`guarana`)

## Identity
- Latin / chemical name: *Paullinia cupana* Kunth ex H.B.K. var. *sorbilis* (Mart.) Ducke, semen (guarana seed) [1].
- Form used in BrainZap (powder, extract and its standardisation): ground whole guarana **seed powder**. It is not an extract and not standardised.
  - **Standardised extracts are excluded from this note and from the range.**
  - Examples seen in the sources: a dry extract with "11-12% caffeine" and an extract with "0.153 g of caffeine per g" [1]. At 110–153 mg/g, these contain roughly 2–3× more caffeine than the seed powder maximum and would make the range meaningless.

## Legal status (food supplements, CZ/EU)
- Vyhláška č. 58/2018 Sb.: see legal-status.md
- EU Novel Food catalogue: see legal-status.md
- Conclusion: see legal-status.md

## Numbers
| Field | Value | Source |
|---|---|---|
| caffeineMgPerG.min | 11 | [1] (EMA HMPC: caffeine 1.1–5.8 %) |
| caffeineMgPerG.max | 60 | [4] (Schimpl et al. 2013: "up to 6% in the seeds") |
| bulkDensityGPerMl | measured, see measurements.md | measured, see measurements.md |
| mgPerServing (modules) | n/a (base ingredient, not a module) | — |
| ulMgPerDay (modules) | n/a; caffeine limits as in caffeine_anhydrous.md (EFSA 2015) | — |

### Caffeine per source

| # | Source | Material | Caffeine as printed | mg/g |
|---|---|---|---|---|
| [1] | EMA HMPC assessment report on guarana seed (2013), section 1.1 | guarana seed, compiled literature | "caffeine (1.1-5.8%)" | **11–58** |
| [1] | same report: Pharmacopée Française quality the HMPC monograph refers to | guarana seed, "rapidly dried with heat" | "not less than 3.5% of caffeine calculated with reference to the dried drug" | ≥ 35 (pharmacopoeial minimum) |
| [1] | same report: seed powders used in cited studies | guarana seed powder | "2.1% of caffeine"; "500 mg of guarana seed powder containing 21 mg of caffeine"; "guarana seed powder (4% caffeine)" | 21; 42; 40 |
| [3] | Schimpl et al. 2014, *Phytochemistry* | seeds of 5 guarana cultivars | "caffeine accumulated in the seeds and reached levels from 3.3% to 5.8%" | **33–58** |
| [4] | Schimpl et al. 2013, *J Ethnopharmacol* (review) | seeds | "can be up to 6% in the seeds" | **≤ 60** |
| [5] | da Silva Junior et al. 2024, *Int J Food Sci* | Bahia seeds, freeze-dried, non-irradiated controls | "24.0 … g kg−1" and "33.7 … g kg−1" | 24.0; 33.7 |

**Combined min–max: 11–60 mg/g** (4 sources from 3 independent groups: EMA HMPC [1]; Schimpl/Mazzafera [3] [4]; da Silva Junior/de Jesus [5]). Percent converts to mg/g as X % × 10.

Notes:
- **The bounds are a literature minimum and a review maximum.** 11 mg/g is the lowest value in EMA's compiled range. 60 mg/g is a review statement ("up to 6%"), not a single measurement. The highest primary measurement is 58 mg/g [3], which matches EMA's 5.8 %. Using 60 is the conservative choice.
- **The minimum is far below the Ph. Fr. quality floor.** Powder that meets Ph. Fr. should contain at least 35 mg/g [1]. The minimum does not affect the calculator's safety, which uses the max.
- **Unclear values in [5].** In its drying comparison, the paper reports averages of "54" (alguidar-dried) and ">75 mg kg−1" (sun-dried). Those units cannot be right for caffeine next to the 24.0 and 33.7 g kg−1 controls. These two values are **unclear and not used**. Its introduction cites 2.5–6.0 %, a secondary citation, also not used.
- **No guarana range was given to check against.** All sources agree on a maximum near 58–60 mg/g.

## Safety
- EU herbal monograph (HMPC, traditional use, powdered seed, adult single dose 450 mg up to 5 times daily) [2]:
  - 4.3 Contraindications: "Hypersensitivity to the active substance. Gastric and duodenal ulcers, cardiovascular disorders such as hypertension and arrhythmias, hyperthyroidism."
  - 4.4: "The use in children and adolescents under 18 years of age has not been established due to lack of adequate data." Also: "Not recommended before bedtime as it may cause sleep disturbances."
  - 4.5: "Persons taking MAO-inhibitor drugs should use Paulliniae semen with caution. Caffeine containing preparations reduce sedative action and increase side effects caused by sympathomimetic drugs."
  - 4.6: "Safety during pregnancy and lactation has not been established. In the absence of sufficient data, the use during pregnancy and lactation is not recommended."
- 2022 HMPC addendum [6]: Eudravigilance had 6 palpitation reports; "the causality … could be potentially referred to the caffeine content of the plant". The assessor found no new safety concerns.
- Contraindications (map to screening flags):
  - pregnancy_or_breastfeeding: not recommended [2]. → Flag: exclude.
  - under_18: not recommended [2]. → Flag: exclude.
  - heart_or_blood_pressure: contraindicated for "cardiovascular disorders such as hypertension and arrhythmias" [2]. → Flag: exclude.
  - medication: MAO inhibitors and sympathomimetics [2], plus all caffeine interactions (caffeine_anhydrous.md). → Flag: exclude or consult.
  - **No matching flag (owner decision):** gastric or duodenal ulcers and hyperthyroidism are contraindications in [2], but no screening flag covers them.
- Interactions [1], from the German well-established-use information quoted in the assessment report:
  - Caffeine from guarana "may decrease the sedative effects of numerous substances such as hypnotics. It increases the effects of pressor drugs and thyroid medications."
  - "Oral contraceptives (birth-control pills), cimetidine, disulfiram reduce the degradation of caffeine in the liver."
  - "The elimination of theophylline is decreased by caffeine."
  - Quinolone antibiotics "may delay the elimination of caffeine".
  - The report also notes potential interactions with "ephedrine, phenelzine, monoamine oxidase (MAO) inhibitors, adenosine, clozapine, benzodiazepines, propranolol and metoprolol, phenylpropanolamine and quinolone antibiotics".
- EFSA 2015 caffeine limits apply to the caffeine from guarana. All sources count toward the 200 mg single-dose and 400 mg/day figures (caffeine_anhydrous.md).

## Claims we may print
- **Authorised EU claims: none.**
- The EU Register [7] lists two guarana entries, both Non-authorised:
  - "natural antioxidant, protect organism from oxidative damage, powerful antioxidants beneficial to human health" (Art. 13(1), extract of guarana);
  - "Helps to burn fat" (Art. 13(5), guarana + green tea extracts).
- Botanical Art. 13(1) claims that are "on hold" do not appear in the public register search. **We print no guarana health claims.**
- The HMPC traditional-use indication ("symptoms of fatigue and sensation of weakness") [2] applies to traditional herbal medicinal products. It is not a food health claim and must not be printed as one.

## Sources
1. EMA HMPC, "Assessment report on Paullinia cupana Kunth ex H.B.K. var. sorbilis (Mart.) Ducke, semen", EMA/HMPC/897384/2011, Final, 15 January 2013.
   - https://www.ema.europa.eu/en/documents/herbal-report/final-assessment-report-paullinia-cupana-kunth-ex-hbk-var-sorbilis-mart-ducke-semen-first-version_en.pdf
   - Accessed 2026-12-06.
2. EMA HMPC, "Community herbal monograph on Paullinia cupana Kunth ex H.B.K. var. sorbilis (Mart.) Ducke, semen", EMA/HMPC/897344/2011, 15 January 2013.
   - https://www.ema.europa.eu/en/documents/herbal-monograph/final-community-herbal-monograph-paullinia-cupana-kunth-ex-hbk-var-sorbilis-mart-ducke-semen-first-version_en.pdf
   - Overview page: https://www.ema.europa.eu/en/medicines/herbal/paulliniae-semen
   - Accessed 2026-12-06.
3. Schimpl FC, Kiyota E, Mayer JL, Gonçalves JF, da Silva JF, Mazzafera P. "Molecular and biochemical characterization of caffeine synthase and purine alkaloid concentration in guarana fruit." *Phytochemistry* 2014;105:25-36, doi 10.1016/j.phytochem.2014.04.018.
   - Abstract: https://pubmed.ncbi.nlm.nih.gov/24856135/
   - Accessed 2026-12-06.
4. Schimpl FC, da Silva JF, Gonçalves JF, Mazzafera P. "Guarana: revisiting a highly caffeinated plant from the Amazon." *J Ethnopharmacol* 2013;150(1):14-31, doi 10.1016/j.jep.2013.08.023.
   - Abstract: https://pubmed.ncbi.nlm.nih.gov/23981847/
   - Accessed 2026-12-06.
5. da Silva Junior ALS, Nascimento MM, Santos HM, Lôbo IP, de Oliveira RA, de Jesus RM. "Methylxanthine and Flavonoid Contents from Guarana Seeds (Paullinia cupana): Comparison of Different Drying Techniques and Effects of UV Radiation." *Int J Food Sci* 2024:7310510, doi 10.1155/2024/7310510.
   - https://pmc.ncbi.nlm.nih.gov/articles/PMC11233186/ (read via Europe PMC full-text XML)
   - Accessed 2026-12-06.
6. EMA HMPC, "Addendum to Assessment report on Paullinia cupana Kunth (syn. Paullinia sorbilis Mart.), semen", EMA/HMPC/684020/2021, 23 November 2022.
   - https://www.ema.europa.eu/en/documents/herbal-report/addendum-assessment-report-paullinia-cupana-kunth-syn-paullinia-sorbilis-mart-semen_en.pdf
   - Accessed 2026-12-06.
7. EU Register of nutrition and health claims made on foods, European Commission.
   - https://ec.europa.eu/food/food-feed-portal/screen/health-claims/eu-register (dataset read via https://ec.europa.eu/food/food-feed-portal/backend/api/policy-items?foodDomain=nut&authorisationType=nut_auth)
   - Accessed 2026-12-06.

## Owner approval
- Approved by: — Date: —
