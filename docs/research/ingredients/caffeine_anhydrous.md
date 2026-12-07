# Kofein bezvodý (`caffeine_anhydrous`)

## Identity
- Latin / chemical name: Coffeinum; caffeine, 1,3,7-trimethyl-3,7-dihydro-1H-purine-2,6-dione, C8H10N4O2, Mr 194.2, CAS 58-08-2 (Ph. Eur. 7.0 monograph 0267 [1]).
- Form used in BrainZap (powder, extract and its standardisation): pure anhydrous caffeine powder of pharmacopoeial (Ph. Eur. / USP) quality. It is not an extract.

## Legal status (food supplements, CZ/EU)
- Vyhláška č. 58/2018 Sb.: see legal-status.md
- EU Novel Food catalogue: see legal-status.md
- Conclusion: see legal-status.md

## Numbers
| Field | Value | Source |
|---|---|---|
| caffeineMgPerG.min | 980 | [3] (USP 2024: NLT 98.0 %, anhydrous basis) |
| caffeineMgPerG.max | 1020 | [3] (USP 2024: NMT 102.0 %, anhydrous basis) |
| bulkDensityGPerMl | measured, see measurements.md | measured, see measurements.md |
| mgPerServing (modules) | n/a (base ingredient, not a module) | — |
| ulMgPerDay (modules) | n/a; caffeine limits are in Safety (EFSA 2015) | [5], [6] |

### Assay ranges, per source

| # | Source | Assay as printed | Basis | mg/g |
|---|---|---|---|---|
| [1] | Ph. Eur. 7.0, monograph 04/2008:0267 "Caffeine" | 98.5–101.5 per cent | dried substance | 985–1015 |
| [2] | USP 35–NF 30, "Caffeine" (doi 10.31003/USPNF_M11170_04_01, USP 2019 preview) | NLT 98.5 % and NMT 101.0 % | anhydrous basis | 985–1010 |
| [3] | USP–NF, "Caffeine" (doi 10.31003/USPNF_M11170_05_01, USP 2024 preview) | NLT 98.0 % and NMT 102.0 % | anhydrous basis | 980–1020 |

**Combined min–max: 980–1020 mg/g** (3 sources, 2 pharmacopoeias).

The existing draft in `src/data/ingredients.yaml` (985–1015) matches the Ph. Eur. 7.0 range only. The combined range is slightly wider. The owner decides which to use.

**Conversion.** An assay of X % means X g of caffeine per 100 g of substance, which is 10·X mg/g. So 98.0 % = 980 mg/g and 102.0 % = 1020 mg/g.

Notes on the conversion:
- **Basis.** The limits apply to the dried (Ph. Eur.) or anhydrous (USP) substance. Ph. Eur. 7.0 caps loss on drying at 0.5 %. At that cap, the lowest as-is content is 985 × 0.995 = 980 mg/g, which equals the USP 2024 minimum. This is my own calculation.
- **Assays above 100 %.** Values over 1000 mg/g are analytical tolerance. Physically, pure caffeine cannot contain more than 1000 mg/g. Using 1020 as the upper bound is therefore conservative.
- **Monohydrate.** The USP monograph also covers caffeine monohydrate (Mr 212.21 vs 194.19 for anhydrous). Monohydrate sold "as is" would contain about 194.19 / 212.21 ≈ 915 mg/g. This is my calculation from the USP molar masses. It is lower, so it is the safe direction. BrainZap specifies the anhydrous form.

**Verbatim assay text (re-read 2026-12-07).**
- [1] Ph. Eur. 7.0, monograph 04/2008:0267, DEFINITION: "Content : 98.5 per cent to 101.5 per cent (dried substance)." TESTS: "Loss on drying (2.2.32) : maximum 0.5 per cent, determined on 1.000 g by drying in an oven at 105 °C for 1 h."
- [2] USP (2019) preview, DEFINITION: "Caffeine is anhydrous or contains one molecule of water of hydration. It contains NLT 98.5% and NMT 101.0% of C8H10N4O2, calculated on the anhydrous basis."
- [3] USP (2024) preview, DEFINITION: "Caffeine is anhydrous or contains one molecule of water of hydration. It contains NLT 98.0% and NMT 102.0% of caffeine (C8H10N4O2), calculated on the anhydrous basis."
- EDQM: I found no openly accessible EDQM page with the text of the current Ph. Eur. monograph 0267 (the current edition is sold by subscription), so the current edition is not quoted. The Ph. Eur. quote is from the 7.0 edition via a third-party mirror, not from an official host. The USP quotes are from USP's own preview pages.

**Data entry.** `src/data/ingredients.yaml` uses 985–1015 mg/g, which is the Ph. Eur. 7.0 range [1] (dried substance). It cites [1] and [3]. Switching to the combined 980–1020 is an owner decision.

**Label override (`caffeineOverridePercent`).** 90–100 % is not from a pharmacopoeia. It is the allowed range for a caffeine % read off a package label, set in the BrainZap spec, section 12.2 [11]. A label value below the pharmacopoeial minimum (for example a caffeine blend) is treated as an exact non-standard product (spec 12.6, 14.3).

**Source access (please check).**
- [1] is a third-party mirror (drugfuture.com) of the Ph. Eur. 7.0 text. The current Ph. Eur. edition is not openly accessible, so I could not confirm whether the current text is unchanged.
- [2] and [3] are USP's own public preview pages, which show the DEFINITION section. The full monograph is behind a subscription.

## Safety
- Contraindications (map to screening flags):
  - **pregnancy_or_breastfeeding**: EFSA [5] [6]: "Caffeine intakes from all sources up to 200mg per day consumed throughout the day do not raise safety concerns for the foetus." The same limit is stated for "Pregnant/lactating women". EFSA also links excessive caffeine in pregnant women to "stunted foetus development" [6]. → Flag: exclude, or cap at 200 mg/day from all sources (owner decision).
  - **under_18**: EFSA [6]: a level of 3 mg/kg bw per day applies to children and adolescents for single doses and for habitual consumption. FDA [7] warns that teenagers and young adults may be drawn to pure caffeine without recognising the risks. → Flag: exclude.
  - **heart_or_blood_pressure**: FDA [7]: "Symptoms of caffeine overdose can include rapid or dangerously erratic heartbeat, seizures and death." EFSA [6]: "excessive caffeine consumption has been linked to cardiovascular problems". EFSA's assessment did not cover people with a disease or medical condition [6], so the EFSA limits do not cover this group. → Flag: exclude.
  - **medication**: see Interactions. EFSA's assessment did not consider caffeine "in combination with medicines and/or drugs of abuse" [6]. → Flag: exclude, or tell the user to consult a doctor or pharmacist.
- EFSA 2015 figures (NDA Panel, "Scientific Opinion on the safety of caffeine", EFSA Journal 2015;13(5):4102, doi 10.2903/j.efsa.2015.4102 [5]). Quoted from EFSA's own summary [6]:
  - "Single doses of caffeine up to 200mg – about 3mg per kilogram of body weight (mg/kg bw) from all sources do not raise safety concerns for the general healthy adult population."
  - "Intakes up to 400mg per day (about 5.7mg/kg bw per day) consumed throughout the day do not raise safety concerns for healthy adults in the general population, except pregnant women."
  - "Single doses of 100mg (about 1.4mg/kg bw) of caffeine may affect sleep duration and patterns in some adults, particularly when consumed close to bedtime."
  - 200 mg single doses are also of no concern "when consumed less than two hours prior to intense physical exercise under normal environmental conditions".
  - Other constituents of energy drinks at usual concentrations, and alcohol up to about 0.65 g/kg bw, "would not affect the safety of single doses of caffeine up to 200mg".
- FDA on pure and highly concentrated caffeine [7] [8]:
  - "A single teaspoon of pure powdered caffeine is roughly equivalent to the amount of caffeine in 28 cups of coffee."
  - "The FDA is aware of at least two deaths related to these products in otherwise healthy individuals."
  - "The FDA advises consumers to avoid pure and highly concentrated caffeine sold in bulk."
  - FDA's April 2018 industry guidance says "FDA considers some such products to be adulterated under section 402(f)(1)(A) of the Federal Food, Drug, and Cosmetic Act" [8].
  - **Relevance to BrainZap:** the home user handles bulk pure caffeine powder. Weighing errors of a few hundred milligrams already exceed the EFSA single-dose level. This supports printing a strong handling warning (owner decision on wording).
- Interactions [9]:
  - Caffeine is metabolised by CYP1A2. Carrillo & Benitez (2000) list potent CYP1A2 inhibitors that can cause caffeine to accumulate, quoted from the abstract: "certain selective serotonin reuptake inhibitors (particularly fluvoxamine), antiarrhythmics (mexiletine), antipsychotics (clozapine), psoralens, idrocilamide and phenylpropanolamine, bronchodilators (furafylline and theophylline) and quinolones (enoxacin)".
  - The same abstract says interactions "may cause toxic effects during concomitant administration of caffeine and certain drugs used for cardiovascular, CNS … gastrointestinal, infectious, respiratory and skin disorders."
  - An official list of caffeine interactions also appears in the EMA HMPC guarana assessment report (see guarana.md, [5] there). It covers hypnotics, pressor drugs, thyroid medications, oral contraceptives, cimetidine, disulfiram, theophylline and quinolone antibiotics.

## Claims we may print
- **Authorised EU claims: none.**
- The EU Register of nutrition and health claims [4] has no authorised claim for caffeine. Every caffeine entry is "Non-authorised", for example:
  - "Caffeine helps to increase alertness* (* For intakes of caffeine between 40 mg per serving and 75 mg per serving)", Art. 13(5), refused by Commission Regulation (EU) 2016/1411 [10].
  - Art. 13(1) caffeine claims on fat oxidation, energy expenditure, physical performance and endurance (EFSA 2011;9(4):2053, 2054; 2011;9(6):2247).
- Regulation (EU) 2016/1411 [10], recital 6, notes that EFSA had earlier given a favourable opinion on caffeine and alertness for products with at least 75 mg per serving. That claim is not in the register as authorised.
- The register's public search covers only Authorised, Non-authorised and Revoked claims. A claim still pending would not appear there. **Conclusion: we print no caffeine health claims.**

## Sources
1. European Pharmacopoeia 7.0, monograph 04/2008:0267 "Caffeine / Coffeinum", read via the third-party mirror drugfuture.com, https://www.drugfuture.com/Pharmacopoeia/EP7/DATA/0267E.PDF, accessed 2026-12-06, re-read 2026-12-07.
2. USP–NF, "Caffeine", USP 35–NF 30 / United States Pharmacopeia (2019), DEFINITION preview, USP, https://doi.usp.org/USPNF/USPNF_M11170_04_01.html, accessed 2026-12-06, re-read 2026-12-07. The same text was also read on the mirror https://www.drugfuture.com/Pharmacopoeia/USP35/data/v35300/usp35nf30s0_m11170.html.
3. USP–NF, "Caffeine", United States Pharmacopeia (2024), DEFINITION preview, USP, https://doi.usp.org/USPNF/USPNF_M11170_05_01.html, accessed 2026-12-06, re-read 2026-12-07.
4. EU Register of nutrition and health claims made on foods, European Commission, https://ec.europa.eu/food/food-feed-portal/screen/health-claims/eu-register, accessed 2026-12-06. The dataset was read from the register's backend endpoint https://ec.europa.eu/food/food-feed-portal/backend/api/policy-items?foodDomain=nut&authorisationType=nut_auth: 2337 entries, of which 269 are authorised.
5. EFSA NDA Panel, "Scientific Opinion on the safety of caffeine", EFSA Journal 2015;13(5):4102, doi 10.2903/j.efsa.2015.4102, https://efsa.onlinelibrary.wiley.com/doi/10.2903/j.efsa.2015.4102, accessed 2026-12-06. Not accessible: HTTP 403. The figures above were taken from [6].
6. "EFSA explains risk assessment: Caffeine", EFSA (2015), https://www.efsa.europa.eu/sites/default/files/corporate_publications/files/efsaexplainscaffeine150527.pdf, accessed 2026-12-06.
7. "FDA Warns Consumers About Pure and Highly Concentrated Caffeine", U.S. FDA, content current as of 04/13/2018, https://www.fda.gov/food/information-select-dietary-supplement-ingredients-and-other-substances/fda-warns-consumers-about-pure-and-highly-concentrated-caffeine, accessed 2026-12-06.
8. "Guidance for Industry: Highly Concentrated Caffeine in Dietary Supplements", U.S. FDA, April 2018, https://www.fda.gov/regulatory-information/search-fda-guidance-documents/guidance-industry-highly-concentrated-caffeine-dietary-supplements, accessed 2026-12-06.
9. Carrillo JA, Benitez J. "Clinically significant pharmacokinetic interactions between dietary caffeine and medications." Clin Pharmacokinet. 2000;39(2):127-53, doi 10.2165/00003088-200039020-00004, PubMed abstract, https://pubmed.ncbi.nlm.nih.gov/10976659/, accessed 2026-12-06.
10. Commission Regulation (EU) 2016/1411 of 24 August 2016 refusing to authorise certain health claims made on foods…, recitals 5–6. Read on legislation.gov.uk (EUR-Lex returned an empty page to the fetcher), https://www.legislation.gov.uk/eur/2016/1411/data.xht, accessed 2026-12-06. EUR-Lex: http://eur-lex.europa.eu/legal-content/EN/TXT/?uri=uriserv:OJ.L_.2016.230.01.0001.01.ENG
11. BrainZap rework design spec, sections 12.2, 12.6 and 14.3, https://github.com/ceskytunak/brainzap/blob/main/docs/superpowers/specs/2026-12-06-brainzap-rework-design.md, accessed 2026-12-07.

## Owner approval
- Approved by: — Date: —
