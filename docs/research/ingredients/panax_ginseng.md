# Všehoj ženšenový, ženšen (`panax_ginseng`)

## Identity
- Latin / chemical name: *Panax ginseng* C.A.Mey., radix (ginseng root) [1]. Czech names: "všehoj ženšenový" (vyhláška č. 58/2018 Sb., see legal-status.md); "všehojový kořen" (Czech name of the herbal substance in the EMA monograph [1]).
- Form used in BrainZap (powder, extract and its standardisation): **dried root powder** (EMA preparation b, "Powdered herbal substance", white ginseng; red ginseng powder is preparation k) [1]. Not standardised.
  - **Default:** dried root, DER 1:1. The dose is a **fixed amount per serving** in every mode (spec section 12.1).
  - **Package override (spec section 12.2):** the user may enter the extract ratio (DER n:1) printed on the package. The dose stays in dried-root equivalents, so the extract mass per serving = `mgPerServing / n`. Proposed bounds are below.

## Legal status (food supplements, CZ/EU)
Summary of legal-status.md:
- Vyhláška č. 58/2018 Sb.: Annex 1, part 1, row 9: "Panax ginseng (všehoj ženšenový) | sušený kořen | 2000 mg". This is the maximum amount of **dried root** in the daily dose. The decree does not mention other plant parts or extracts, and it does not say how to convert an extract to the dried-root limit.
- EU Novel Food catalogue: entry "Panax ginseng C.A.Mey." (last updated 26/07/2023), whole plant: NOT NOVEL IN FOOD.
- Conclusion: **allowed with conditions**: dried root, max. 2000 mg in the daily dose. Owner decision (2026-12-06): part of the **default base**, staying within the decree limit.

## Numbers
| Field | Value | Source |
|---|---|---|
| caffeineMgPerG.min | n/a (not a caffeine source) | — |
| caffeineMgPerG.max | n/a (not a caffeine source) | — |
| bulkDensityGPerMl | measured, see measurements.md | measured, see measurements.md |
| mgPerServing (modules) | **600** (proposed; dried-root equivalent; fixed in every mode) | arithmetic below, from [1] [3] [4] |
| ulMgPerDay (modules) | **2000** (dried root) | vyhláška č. 58/2018 Sb., Annex 1, part 1, row 9 [4] (see legal-status.md) |

### Extract-ratio override (`extractRatioOverride`)
| Field | Value | Source |
|---|---|---|
| extractRatioOverride.min | **1** (= dried root, DER 1:1) | proposed; see below |
| extractRatioOverride.max | **7** | highest DER of the solid extracts in the EMA monograph ("DER 2-7:1", "DER 3-7:1") [1]; same top value in the market overview [2] |

### Doses in the sources
| # | Source | Preparation | Single dose | Daily dose |
|---|---|---|---|---|
| [1] | EMA HMPC EU monograph, Rev. 1 (2024), 4.2 | b) white ginseng, powdered herbal substance | 250–1200 mg | **600–2000 mg**; "once daily (1200 mg), 2-8 times daily" |
| [1] | same | k) red ginseng, powdered herbal substance | 600–1200 mg | 1200–1800 mg; 1–3 times daily |
| [1] | same | a) comminuted root as herbal tea | 1000–2000 mg in 150 ml water | 2–3 times daily |
| [3] | WHO monographs vol. 1 (1999), Radix Ginseng, Posology | dried root | — | "dried root 0.5–2 g by decoction" (taken in the morning) |
| [4] | vyhláška č. 58/2018 Sb. | dried root | — | max. 2000 mg |

### Proposed mgPerServing: 600 mg dried root
Conditions: (a) up to 3 servings a day stay within both the EMA posology and the decree cap; (b) a realistic fixed amount.

| Servings/day | Ginseng/day | Decree ≤ 2000 mg [4] | EMA b) daily 600–2000 mg [1] | EMA b) single 250–1200 mg [1] | WHO 500–2000 mg/day [3] |
|---|---|---|---|---|---|
| 1 | 600 mg | yes | yes (lower bound) | yes | yes |
| 2 | 1200 mg | yes | yes | yes | yes |
| 3 | 1800 mg | yes (200 mg margin) | yes | yes | yes |

- Upper limit from the decree: 2000 mg / 3 servings = 666.7 mg per serving.
- With the spec's mechanism, `floor(2000 / 600) = 3`, so ginseng itself caps the day at 3 servings, matching the owner's maximum.
- **Why not 666 mg:** 3 × 666 = 1998 mg leaves only 2 mg of headroom against weighing errors at home. 600 mg leaves 200 mg (10 %).
- **Why not lower:** 600 mg is the lowest daily dose in the EMA posology for powdered root [1]. One serving of 600 mg is still a traditional daily dose. One serving of 500 mg would fall below EMA's 600 mg daily minimum, though it is within WHO's 0.5–2 g.
- 600 mg also fits the red ginseng powder single dose (600–1200 mg) [1]. Three servings (1800 mg) equal the top of the red ginseng daily range.
- **Alternative for the owner: 500 mg.** It takes less capsule space (3 × 500 = 1500 mg/day). Its drawback is that 1 serving a day is below EMA's daily minimum. Capsule volume can only be checked once the bulk density is measured: `600 mg / bulkDensity` ml per serving, with up to 3 capsules × `volumeMl` × 0.9 per serving (spec step 6), shared with caffeine, modules and filler.

### Proposed extract-ratio bounds: min 1, max 7
- Extract mass per serving = 600 / n mg, so n = 1 gives 600 mg and n = 7 gives 85.7 mg.
- **DERs in the EMA monograph [1]:** dry extracts "DER 2-7:1", "DER 3-7:1" (twice), "DER 3.3-5:1", red ginseng "DER 2-4.5:1". Soft extracts "DER 1.7-3.2:1", "DER 2-6:1", "DER 2.5-3.2:1". The highest value in the monograph is **7:1**.
- **Market overview in the assessment report [2]:** the authorised or registered products list "DER 5:1 (3-7:1)" (several), "DER 5:1", "DER 4-6:1", "DER 3.6-5.5:1", "DER 1.3-3:1", among others. None of the solid or soft extracts listed goes above 7:1.
- **The liquid-extract notation is inverted.** Liquid extracts are written "DER 1:0.8-1.2" and "DER 1:11-13.6" (liquor wine) [1], and "DER 1:16-18" [2]. These mean 1 part root to 11–18 parts liquid, so n < 1. A user who types "11" from such a label would be wrong by a factor of more than 100. The UI should accept only the "n:1" form, and min = 1 rejects n < 1.
- **Higher ratios exist outside the monograph.** The assessment report cites one clinical study with an aqueous extract of "DER 11:1" (Lee SH et al. 2008) [2]. I found no acceptable source for the DERs of extracts sold as food supplements; shops and labels are not sources. If the owner wants to allow, say, 10:1 or 20:1 labels, that is an owner decision without a source.
- **Caveat on equivalence.** The decree sets its limit for dried root only and says nothing about extracts (legal-status.md). EMA does not dose extracts as "root ÷ DER". For example, preparation d) (DER 3–7:1, 4 % ginsenosides) is dosed at "40-200 mg" daily, while c) (DER 2–7:1) is dosed at "200-670 mg" daily [1]. Converting with `600 / n` is the spec's simplification and not an EMA rule.

## Safety
EU herbal monograph (HMPC, **traditional use only**; HMPC proposed no well-established use) [1] [2]:
- 4.2: "The use in children and adolescents under 18 years of age is not recommended". **Duration of use: "up to 3 months.** If the symptoms persist longer than 2 weeks during the use of the medicinal product, a doctor or a qualified health care practitioner should be consulted."
  - The assessment report adds: "Although such effects have been reported only for higher doses and long-term use it is suggested to limit the duration of use of ginseng preparations to 12 weeks" [2], 5.5.8. Several authorised products in the market overview recommend "Up to 3 months, then a pause of 1 month" [2].
- 4.3 Contraindications: "Hypersensitivity to the active substance."
- 4.5 Interactions: "None reported."
- 4.6: "Safety during pregnancy and lactation has not been established. In the absence of sufficient data, the use during pregnancy and lactation is not recommended."
- 4.8 Undesirable effects: stomach discomfort, nausea, vomiting, diarrhoea, constipation; urticaria and itching; **insomnia**. Frequency not known.

Contraindications mapped to the screening flags:
- **pregnancy_or_breastfeeding:** not recommended [1]. WHO: safety in pregnancy and breastfeeding "has not been established" [3]. → Flag: exclude.
- **under_18:** "not recommended" [1]. WHO: safety in children "not been established" [3]. → Flag: exclude.
- **heart_or_blood_pressure:** no contraindication in EMA [1] or WHO [3]. The "Ginseng Abuse Syndrome" includes hypertension. It was described by Siegel in users taking up to 15 g/day, **all of whom also drank caffeinated beverages**, and HMPC judges the causality questionable [2]. Blood-pressure findings in the reviewed trials are inconsistent, with small decreases and small increases [2]. → No source requires the flag for ginseng. The caffeine already triggers this flag. Proposal: keep ginseng under the same flag as the caffeine base, without a separate rule.
- **medication:** see Interactions. → Flag: consult (warfarin, MAO inhibitors such as phenelzine, antidiabetic drugs).
- **No matching flag (owner decision):**
  - **diabetes:** WHO advises: "Diabetic patients should consult a physician prior to taking Radix Ginseng, as ginseng intake may slightly reduce blood glucose levels" [3]. This is covered by `medication` only when the user takes antidiabetic drugs.
  - **duration over 3 months:** no flag covers this. Proposal: print the limit as a usage note ("max. 3 months, then a break"; the break length is from product labels in [2], not from the monograph).
  - **hypersensitivity:** no flag. It is the only formal contraindication [1].

Interactions [2] (assessment report, 5.5.4) and [3]:
- **Warfarin:** one case report: the INR fell to 1.5 two weeks after starting the G115 extract and recovered after stopping. Controlled studies (healthy volunteers; 25 stroke patients with an aqueous extract of 1.5 g/day; 31 valve patients with 1 g Korean red ginseng extract) found no clinically relevant effect. HMPC: "the interaction potential of Panax ginseng preparations with warfarin seems to be of minor relevance". One cited review (Haefeli & Carls 2014) advises closer INR monitoring in the first weeks after starting or stopping ginseng alongside warfarin.
- **MAO inhibitors (phenelzine):** two case reports (headache, tremulousness; manic-like symptoms) [2]. WHO: "The clinical significance of this interaction has not been evaluated" [3]. HMPC calls the causality "doubtful" [2].
- **Antidiabetics / blood glucose:** EMA gives no formal interaction. The assessment report summarises trials showing lower fasting glucose and insulin resistance, for example 2 × 369 mg powder three times daily in type 2 diabetes patients on oral hypoglycaemic agents (Ma et al. 2008) [2]. WHO: see the diabetes precaution above [3]. → Treat as "consult" under `medication`.
- **CYP450:** "Studies in healthy human volunteers showed no clinically relevant impact on CYP3A, CYP1A2, and CYP2D6" [2]. Caffeine is a CYP1A2 substrate, so this matters for BrainZap: CYP1A2 "was not affected" in Gurley et al. 2005 [2].
- **Caffeine (relevant to BrainZap):** all 14 Ginseng Abuse Syndrome subjects used caffeine at the same time, at ginseng doses up to 15 g/day. Symptoms became rare when the dose fell to about 1.7 g/day [2] [3]. BrainZap's maximum of 1.8 g/day is close to that reduced level. HMPC does not consider the syndrome relevant at the monograph doses (max. 6 g/day, ≤ 3 months) [2]. The note is included because BrainZap always combines ginseng with caffeine.

## Claims we may print
- **Authorised EU claims: none.** The EU Register of nutrition and health claims [5] has **no entry** with "ginseng" in it, neither authorised nor non-authorised (dataset searched 2026-12-06).
- **Status: on hold.** Regulation (EU) No 432/2012, recitals (10) and (11), says that claims on "botanical" substances whose evaluation has not been completed "may continue to be used pursuant to Article 28(5) and (6)" of Regulation (EC) No 1924/2006 [6]. The GB government's copy of the Article 13(1) on-hold list [7] has *Panax ginseng* entries, for example ID 3673 "Helps to promote alertness", ID 3675 "Helps to counteract fatigue", ID 3668 (cognitive performance) and ID 3669 (glucose metabolism). **I could not open the European Commission's own on-hold list**, so the EU status of each ID was not checked against it.
- **We print no ginseng health claims.** The HMPC indication "symptoms of asthenia such as fatigue and weakness" [1] is a traditional-medicine indication, not a food claim, and must not be printed as one.

## Sources
Not accessed: the ESCOP monograph on Panax ginseng (not freely available).

1. EMA HMPC, "European Union herbal monograph on Panax ginseng C.A.Mey., radix", EMA/HMPC/27744/2023, Final – Revision 1, 29 May 2024.
   - https://www.ema.europa.eu/en/documents/herbal-monograph/final-european-union-herbal-monograph-panax-ginseng-camey-radix-revision-1_en.pdf
   - Overview page: https://www.ema.europa.eu/en/medicines/herbal/ginseng-radix
   - Accessed 2026-12-06. It supersedes the 2014 Community monograph (EMA/HMPC/321233/2012), which I also opened. Rev. 1 kept the powdered-root posology unchanged.
2. EMA HMPC, "Assessment report on Panax ginseng C.A.Mey., radix", EMA/HMPC/27745/2023, Final – Revision 1, 29 May 2024.
   - https://www.ema.europa.eu/en/documents/herbal-report/final-assessment-report-panax-ginseng-camey-radix-revision-1_en.pdf
   - Accessed 2026-12-06. Sections used: 2.1 market overview, 2.3, 5.5.2–5.5.8, 5.6, 6.
3. World Health Organization, "WHO monographs on selected medicinal plants", Volume 1, Geneva, 1999, ISBN 92 4 154517 8. Monograph "Radix Ginseng" (pp. 168 ff.): Contraindications, Precautions, Adverse reactions, Posology.
   - https://iris.who.int/handle/10665/42052 (PDF read via https://iris.who.int/server/api/core/bitstreams/6e21eaaa-d157-421d-a136-eb61964de18c/content)
   - Accessed 2026-12-06.
4. Vyhláška č. 58/2018 Sb., o doplňcích stravy a složení potravin, Annex 1, part 1, row 9, e-Sbírka, https://www.e-sbirka.cz/sb/2018/58. Taken from legal-status.md (checked there 2026-12-06), not re-read for this note.
5. EU Register of nutrition and health claims made on foods, European Commission.
   - https://ec.europa.eu/food/food-feed-portal/screen/health-claims/eu-register (dataset read via https://ec.europa.eu/food/food-feed-portal/backend/api/policy-items?foodDomain=nut&authorisationType=nut_auth)
   - Accessed 2026-12-06. Searched for "ginseng": 0 entries. Guarana was used as a control and was found.
6. Commission Regulation (EU) No 432/2012, recitals (10) and (11), EUR-Lex.
   - https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0432
   - Accessed 2026-12-06.
7. UK Government (Department of Health and Social Care), "On hold health claims on foods from 1 January 2021", spreadsheet "article-13.1-on-hold-health-claims.ods".
   - Page: https://www.gov.uk/government/publications/on-hold-health-claims-on-foods-from-1-january-2021
   - Spreadsheet: https://assets.publishing.service.gov.uk/media/5fee177dd3bf7f0897f246dc/article-13.1-on-hold-health-claims.ods
   - Accessed 2026-12-06. This is a GB list derived from the EU on-hold claims. Use it as secondary evidence of on-hold status, not as an EU source.

## Owner approval
- Approved by: — Date: —
