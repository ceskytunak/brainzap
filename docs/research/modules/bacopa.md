# Bakopa, brahmi (`bacopa`)

> **Owner decision 2026-12-07: bacopa is out of the project permanently (like B12); no modules are offered.**

## Identity
- Latin / chemical name: *Bacopa monnieri* (L.) Wettst., family Plantaginaceae [1]. English names: bacopa, water hyssop [1]. The Czech name "bakopa" is the one legal-status.md searched for. I found no official source for a full Czech name.
  - **Name trap:** "Brahmi" is also used for gotu kola (*Centella asiatica*). LiverTox lists "Brahmi (a name also used for Gotu kola)" [2], and WHO lists "brahmi" among the vernacular names of *Centella asiatica* (gotu_kola.md). Content must use the Latin name.
- Form used in BrainZap (powder, extract and its standardisation): **dried herb powder** (aerial parts: leaves and stems), not standardised. Owner decision: herb or leaf powder only, **never standardised extracts**.
  - All clinical trials in the systematic reviews used **standardised extracts**, not herb powder: "three different Bacopa extracts were used at dosages of 300-450 mg extract per day" [3]; the meta-analysis included only "standardized extracts" [4]. Their doses do not transfer to herb powder.

## Legal status (food supplements, CZ/EU)
Summary of legal-status.md:
- Vyhláška č. 58/2018 Sb.: not listed in Annex 1 or Annex 2.
- EU Novel Food catalogue: entry "Bacopa monnieri (L.) Wettst." (last updated 17/07/2023) covers "the leaves, herbs, rhizomes and tops". Status: NOT NOVEL IN FOOD SUPPLEMENTS. Any other food use "might be considered to be novel".
- Conclusion: **allowed with conditions**: food supplements only; leaves, herb, rhizomes and tops. Owner decision (2026-12-06): optional module, herb/leaf powder only.

## Numbers
| Field | Value | Source |
|---|---|---|
| caffeineMgPerG.min | n/a (not a caffeine source) | — |
| caffeineMgPerG.max | n/a (not a caffeine source) | — |
| bulkDensityGPerMl | measured, see measurements.md | measured, see measurements.md |
| mgPerServing (modules) | **500** (proposed; dried herb powder) | arithmetic below, from [1] [2] |
| ulMgPerDay (modules) | **none found** (no official UL or maximum) | none in [1]–[4]; no EMA monograph; not in vyhláška 58/2018 Sb. Annex 1 (legal-status.md). EFSA not searched |

### Doses in the sources
| # | Source | Preparation | Daily dose |
|---|---|---|---|
| [1] | Egyptian Drug Authority, Egyptian Herbal Monograph (2024), 6. Posology | "Powdered drug", adults and elderly | **"1–10 gm, daily"** |
| [1] | same | dry ethanolic extract, 20 % bacosides | 200–400 mg daily in divided doses |
| [1] | same | fluid extract 1:2 | 5–12 ml daily, "Equivalent to 1 - 6.5 gm" |
| [2] | NIH LiverTox, "Bacopa monnieri" (last update 24 April 2024) | extract | "300 to 600 mg of the extract daily, the equivalent of 5 to 10 grams of the dried herb" |
| [3] | Pase et al. 2012, systematic review (abstract) | standardised extracts | 300–450 mg extract per day |

### Proposed mgPerServing: 500 mg dried herb powder
| Servings/day | Bacopa/day | Within EDA powder 1–10 g/day [1]? |
|---|---|---|
| 1 | 500 mg | no, below the 1 g minimum |
| 2 | 1000 mg | yes (lower bound) |
| 3 | 1500 mg | yes |

- Without a UL, nothing in the sources limits the number of servings. The day stays capped at 3 servings by ginseng (panax_ginseng.md).
- **Why only 500 mg:** capsule volume. A serving is at most 3 capsules (spec step 6). Ginseng (600 mg) is always in the serving, and gotu kola may be too. Each 500 mg of herb powder takes `500 / bulkDensity` ml. Check this against measurements.md before approving.
- **Honest limitation for the owner:** even 3 servings (1.5 g) are far below the 5–10 g of dried herb that LiverTox gives as equivalent to the extract doses studied [2]. The module therefore delivers a traditional low dose, not a trial dose. This matters only for content, because we print no effect claims.
- **Alternative: 1000 mg per serving.** It would be within EDA's range from 1 serving a day (3 servings = 3 g), but it needs twice the capsule volume. Owner decision after the bulk density is measured.

## Safety
- No EMA HMPC monograph exists. *Bacopa* is not in EMA's list of herbal substances: the downloaded "medicines-output-herbal_medicines-report" table has entries for Ginseng radix and Centellae asiaticae herba but none for Bacopa, and https://www.ema.europa.eu/en/medicines/herbal/bacopae-monnieri-herba returns 404. No WHO monograph either (not in volumes 1–4).
- Best available sources:
  - the Egyptian Drug Authority monograph [1] (a national regulator monograph in EMA format, citing Health Canada's Cognitive Function Products monograph, which I could not open);
  - NIH LiverTox [2];
  - systematic reviews [3] [4] (efficacy only, extracts).
- EDA monograph [1]:
  - 7. Contraindications: "Hypersensitivity to the active substances and to other plants of the same family."
  - 8. Warnings: "Bacopa monnieri may inhibit the acetylcholinesterase enzyme, which may result in increased acetylcholine levels. As a result, Bacopa could counteract the effects of anticholinergic drugs and may worsen bradycardia and exacerbate conditions such as gastrointestinal obstruction, peptic ulcer disease, pulmonary conditions such as asthma, and chronic obstructive pulmonary disease or urogenital tract obstruction".
  - 9. Interactions: "None reported".
  - 10: "Safety during pregnancy and lactation has not been established. In the absence of sufficient data, the use during pregnancy and lactation is not recommended."
  - 12. Undesirable effects: "Digestive disorders including increased stool frequency, nausea, and abdominal cramps".
- LiverTox [2]:
  - Side effects are "only minor and usually short-lived": abdominal pain, nausea, diarrhoea, flatulence, dry mouth, headache, dizziness, insomnia, rash.
  - Bacopa "has not been implicated in cases of clinically apparent liver disease".
  - Likelihood score: "E (unlikely cause of clinically apparent liver injury)".

Contraindications mapped to the screening flags:
- **pregnancy_or_breastfeeding:** not recommended [1]. → Flag: exclude.
- **under_18:** EDA gives the powdered drug only for "Adults and elderly" [1]. Only the standardised extract has a dose for children and adolescents, and BrainZap does not use it. → Flag: exclude.
- **heart_or_blood_pressure:** "may worsen bradycardia" [1]. → Flag: exclude or consult. This is a reason specific to Bacopa, separate from caffeine.
- **medication:** "could counteract the effects of anticholinergic drugs" [1]. → Flag: consult.
- **No matching flag (owner decision):** gastrointestinal obstruction, peptic ulcer disease, asthma or COPD, urogenital tract obstruction [1], and hypersensitivity to the plant family [1].

Interactions:
- Anticholinergic drugs, as above [1]. Otherwise "None reported" [1].
- No clinical interaction data in the sources I opened. **Unclear:** interactions with caffeine or CYP1A2 (not addressed in [1] or [2]).

## Claims we may print
- **Authorised EU claims: none.** The EU Register [5] has **no entry** with "bacopa" in it, neither authorised nor non-authorised (dataset searched 2026-12-06).
- **Status: on hold.** Botanical claims whose evaluation is unfinished may continue to be used under Article 28(5) and (6) of Regulation (EC) No 1924/2006 (Regulation (EU) No 432/2012, recitals 10–11) [6]. The GB government's copy of the Article 13(1) on-hold list [7] has Bacopa entries IDs 2650, 3268, 3986, 4324 and 4361 (memory, cognitive function, antioxidant, gall bladder). I could not open the Commission's own on-hold list.
- **We print no Bacopa health claims.** Neutral wording only, for example "studie zkoumaly standardizované extrakty, ne prášek z natě" with a citation to [3] [4].

## Sources
1. Egyptian Drug Authority (EDA), "Egyptian Herbal Monograph, Volume 1, Traditional wild medicinal plants: Bacopa monnieri (L.) Wettst.", 2024 (date of last compilation 25/12/2023).
   - https://www.edaegypt.gov.eg/media/v04munwn/bacopa-monnieri-l-wettst-2024.pdf
   - Accessed 2026-12-06. A national medicines regulator's monograph. It is not on the plan's preference list, and I use it because no EMA, WHO or EFSA document exists.
2. NIH NIDDK, LiverTox: Clinical and Research Information on Drug-Induced Liver Injury, "Bacopa monnieri", last update 24 April 2024, Bookshelf ID NBK603563, PMID 38718157.
   - https://www.ncbi.nlm.nih.gov/books/NBK603563/
   - Accessed 2026-12-06. Read in the browser, because the automated fetch was blocked by NCBI's browser check.
3. Pase MP, Kean J, Sarris J, Neale C, Scholey AB, Stough C. "The cognitive-enhancing effects of Bacopa monnieri: a systematic review of randomized, controlled human clinical trials." *J Altern Complement Med* 2012;18(7):647-52, doi 10.1089/acm.2011.0367.
   - Abstract: https://pubmed.ncbi.nlm.nih.gov/22747190/
   - Accessed 2026-12-06 (abstract only).
4. Kongkeaw C, Dilokthornsakul P, Thanarangsarit P, Limpeanchob N, Norman Scholfield C. "Meta-analysis of randomized controlled trials on cognitive effects of Bacopa monnieri extract." *J Ethnopharmacol* 2014;151(1):528-35, doi 10.1016/j.jep.2013.11.008.
   - Abstract: https://pubmed.ncbi.nlm.nih.gov/24252493/
   - Accessed 2026-12-06 (abstract only).
5. EU Register of nutrition and health claims made on foods, European Commission.
   - https://ec.europa.eu/food/food-feed-portal/screen/health-claims/eu-register (dataset read via https://ec.europa.eu/food/food-feed-portal/backend/api/policy-items?foodDomain=nut&authorisationType=nut_auth)
   - Accessed 2026-12-06. Searched for "bacopa" and "brahmi": 0 entries.
6. Commission Regulation (EU) No 432/2012, recitals (10) and (11), EUR-Lex.
   - https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0432
   - Accessed 2026-12-06.
7. UK Government (DHSC), "On hold health claims on foods from 1 January 2021", spreadsheet "article-13.1-on-hold-health-claims.ods".
   - https://assets.publishing.service.gov.uk/media/5fee177dd3bf7f0897f246dc/article-13.1-on-hold-health-claims.ods
   - Page: https://www.gov.uk/government/publications/on-hold-health-claims-on-foods-from-1-january-2021
   - Accessed 2026-12-06. This is a GB list derived from the EU on-hold claims. Secondary evidence only.

Not accessed:
- Health Canada NHPID "Cognitive Function Products" monograph (https://webprod.hc-sc.gc.ca/nhpid-bdipsn/atReq.do?atid=fonc.cognitive.func&lang=eng): HTTP 503 from curl and in the browser on 2026-12-06.
- Ayurvedic Pharmacopoeia of India (pcimh.gov.in): TLS certificate error.
- EMA site search: HTTP 403.

## Owner approval
- Approved by: — Date: —
