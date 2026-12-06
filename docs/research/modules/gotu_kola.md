# Centela asijská, pupečník asijský, gotu kola (`gotu_kola`)

## Identity
- Latin / chemical name: *Centella asiatica* (L.) Urb., herba; family Apiaceae (Umbelliferae) [1] [3]. Synonym: *Hydrocotyle asiatica* L. [3]. Czech name of the herbal substance in the EMA monograph: "nať centely asijské" [1]. The name "pupečník asijský" is the one legal-status.md searched for. I opened no official source that uses it.
  - **Name trap:** WHO lists "brahmi" among this plant's vernacular names [3]. "Brahmi" is also the usual name of *Bacopa monnieri* (bacopa.md). Content must use the Latin name.
- Form used in BrainZap (powder, extract and its standardisation): **dried herb powder** (aerial parts: leaves, stems, flowers), not standardised. Owner decision: herb or leaf powder only.
  - **Never** standardised extracts.
  - **Never** the "Centella asiatica extract (standardised to 40 % triterpenes)", which is a **novel food** (legal-status.md).

## Legal status (food supplements, CZ/EU)
Summary of legal-status.md:
- Vyhláška č. 58/2018 Sb.: not listed in Annex 1 or Annex 2.
- EU Novel Food catalogue: entry "Centella asiatica (L.) Urb." (last updated 22/01/2026) covers "the stem, flowers and leaves": NOT NOVEL IN FOOD. The "extract (standardised to 40 % triterpenes)" is NOVEL FOOD, after a request to the Czech competent authority.
- Conclusion: **allowed with conditions**: stem, flowers and leaves; not the 40 % triterpene extract. Owner decision (2026-12-06): optional module, herb/leaf powder only.

## Numbers
| Field | Value | Source |
|---|---|---|
| caffeineMgPerG.min | n/a (not a caffeine source) | — |
| caffeineMgPerG.max | n/a (not a caffeine source) | — |
| bulkDensityGPerMl | measured, see measurements.md | measured, see measurements.md |
| mgPerServing (modules) | **330** (proposed; dried herb powder) | WHO lowest single oral dose [3]; arithmetic below |
| ulMgPerDay (modules) | **none found** (no official UL or maximum) | searched [1]–[3], EU Register; see the optional internal cap below |

### Doses in the sources
| # | Source | Preparation and route | Dose |
|---|---|---|---|
| [3] | WHO monographs vol. 1 (1999), Herba Centellae, Posology | dried herb, **oral** | "0.33–0.68 g or by oral infusion of a similar amount three times daily" → 0.99–2.04 g/day |
| [2] | EMA HMPC assessment report (2022), section 6, quoting the British Herbal Pharmacopoeia 1983 | dried herb | "0.6 g of dried herb or as infusion thrice daily" (1.8 g/day). **HMPC refused to adopt this for oral use** |
| [1] | EMA HMPC EU monograph (2022), 4.2 | powder or infusion, **cutaneous only** | single 0.6 g, daily 1.8 g; "Not to be used for more than 1 week" |
| [2] | same report, 3.4 / 6 | dried powdered aerial parts, rats, oral, 30 days | signs of liver and kidney toxicity at 500 mg/kg (**human-equivalent dose about 4 g**) and 1000 mg/kg (about 8 g) |

### Proposed mgPerServing: 330 mg dried herb powder
| Servings/day | Gotu kola/day | WHO oral 0.99–2.04 g/day [3] | BHP 1.8 g/day [2] | vs. rat-toxic HED ~4 g [2] |
|---|---|---|---|---|
| 1 | 330 mg | below (= one WHO single dose) | below | about 1/12 |
| 2 | 660 mg | below | below | about 1/6 |
| 3 | 990 mg | yes (lower bound) | below | about 1/4 |

- 330 mg is WHO's lowest single dose [3]. Three servings reach WHO's lowest daily dose and stay at about half of the BHP daily dose that HMPC would not accept for oral use [2]. Given the safety concerns below, the lower end is the conservative choice.
- **Optional internal cap (owner decision, not an official limit):** `ulMgPerDay = 1000`. Then `floor(1000 / 330) = 3`, which matches the ginseng cap and documents the reasoning in the data. No official UL exists, so this must be labelled as BrainZap's own limit.

## Safety
**Important for the owner: EMA HMPC excluded oral use of Centella.**
- The EU monograph covers **cutaneous use only** ("aid in healing of minor wounds") [1].
- The assessment report concludes: "oral use of Centella asiatica has not been reported in the HMPC monograph due to concerns on potential anti-fertility and hepatotoxic effects in humans, taking also into account that there are other effective and safe therapeutic options available" [2], 5.6.
- In 2.3 HMPC adds that even the British Herbal Pharmacopoeia's oral traditional use "cannot be included in the monograph" "due to these safety concerns" [2].
- This does not change the food-law status (legal-status.md), but it is the strongest official safety signal among the six plants. Please reconsider whether to offer this module. If you keep it, the module needs firm warnings.

Hepatotoxicity case reports (oral use):
- **Jorge & Jorge 2005** [4]: "three women (61, 52 and 49 years old) who developed jaundice after taking Centella asiatica for 30, 20 and 60 days".
  - ALT 1193, 1694 and 324 U/L.
  - Histology: granulomatous hepatitis; chronic hepatitis "with cirrhotic transformation"; granulomatous hepatitis.
  - All improved after stopping. "The first patient took Centella asiatica again, with recurrence of the damage."
  - The authors could not rule out that stopping Centella alone explained the recovery. HMPC cites this case series in full [2], 5.3.
- **Dantuluri et al. 2011** [5]: "Gotu Kola induced hepatotoxicity in a child". PubMed has no abstract. HMPC summarises it [2], 5.3: a 15-year-old girl taking an internet-bought herbal product ("20 mg per day, active ingredient Gotu Kola") for 6 weeks. ALT rose to 3222 IU/L and INR to 2.7, with "a temporal association" and immediate improvement after stopping.
- **Santos et al. 2021** [6], a systematic review of herbal hepatotoxicity reports from Latin America (17 records, 23 cases): "Centella asiatica, Carthamus tinctorius, and Herbalife® were the most reported HDS culprit products" (abstract).
- HMPC overall: "there are several case reports of hepatotoxicity cited in literature with the assumption of oral Centella asiatica preparations, but without a conclusive causal relationship" [2], 5.6.

Other safety data:
- Fertility: ethanolic extracts harmed male rat fertility from 50 mg/kg (HED about 480 mg for a 50 kg adult) and reduced birth rate in pregnant rats. HMPC: "the potential for anti-fertility effects of Centella asiatica in humans when taken orally cannot be completely ruled out" [2], 3.4. These were extracts, not herb powder.
- Pregnancy: "reputed abortifacient and to modify the menstrual cycle"; ESCOP 2009, as quoted by HMPC: "Not be used during pregnancy without medical advice" [2], 5.5.5. EU monograph (cutaneous): "not recommended" [1].
- Contraindication: "Hypersensitivity to the active substance and to other plants of the Apiaceae (Umbeliferae) family" [1]; WHO: "Allergy to plants of the Apiaceae family" [3].
- Adverse events (Thai pharmacovigilance 2000–2008, 42 reports): mostly gastrointestinal, plus anorexia, dizziness and palpitations (12 events) [2], 5.3.

Contraindications mapped to the screening flags:
- **pregnancy_or_breastfeeding:** not recommended; reputed abortifacient; fertility signal in rats [1] [2]. → Flag: exclude.
- **under_18:** "not recommended" (cutaneous monograph) [1]; one hepatotoxicity case was in a 15-year-old [2] [5]. → Flag: exclude.
- **heart_or_blood_pressure:** no contraindication found. Palpitations appear among the reported adverse events [2]. → No source requires the flag. Proposal: no additional rule.
- **medication:** "Caution should be advised in patients who are already taking substances having sedative properties with the aim to avoid additive effect" [2], 5.3. → Flag: consult.
- **No matching flag (owner decision):**
  - **liver disease** (hepatotoxicity case reports [2] [4] [5] [6]): no flag. This is the most important gap.
  - **trying to conceive / fertility** (rat data [2]): no flag.
  - **Apiaceae allergy** (for example celery, carrot, fennel, which belong to the same family): contraindicated [1] [3], no flag.
  - **Duration:** no oral duration limit exists in any source, because the only EMA limit ("not more than 1 week") is for cutaneous use [1]. Proposal: a usage note.

Interactions:
- EU monograph: "None reported" [1].
- Non-clinical data [2], 3.4:
  - Ethanolic extracts "strongly inhibited only CYP 2C9 and CYP 1A2" in vitro, and dichloromethane extract inhibited CYP 2C9.
  - Other extracts showed no significant CYP inhibition.
  - In rats, "Centella asiatica increased bioavailability of amitriptyline".
  - **Relevant to BrainZap:** caffeine is metabolised by CYP1A2. These are in-vitro extract data, so whether herb powder in humans changes caffeine clearance is **unclear**.
- Sedatives: additive effect possible, see above [2].

## Claims we may print
- **Authorised EU claims: none.** The EU Register [7] has **no entry** with "centella", "gotu" or "hydrocotyle" in it, neither authorised nor non-authorised (dataset searched 2026-12-06).
- **Status: on hold.** Botanical claims whose evaluation is unfinished may continue to be used under Article 28(5) and (6) of Regulation (EC) No 1924/2006 (Regulation (EU) No 432/2012, recitals 10–11) [8]. The GB government's copy of the on-hold list [9] has Centella entries IDs 2518, 2519, 2520, 3700 and 3742 (wound healing, cardiovascular, digestive, cognitive performance, venous circulation). I could not open the Commission's own on-hold list.
- **We print no gotu kola health claims.** The HMPC indication "aid in healing of minor wounds" [1] is cutaneous and medicinal, and must never be printed.

## Sources
1. EMA HMPC, "European Union herbal monograph on Centella asiatica (L.) Urb., herba", EMA/HMPC/489142/2020, Final, 30 March 2022.
   - https://www.ema.europa.eu/en/documents/herbal-monograph/european-union-herbal-monograph-centella-asiatica-l-urb-herba-revision-1_en.pdf
   - Overview page: https://www.ema.europa.eu/en/medicines/herbal/centellae-asiaticae-herba
   - Accessed 2026-12-06.
2. EMA HMPC, "Assessment report on Centella asiatica (L.) Urb., herba", EMA/HMPC/489140/2020, Final, 30 March 2022.
   - https://www.ema.europa.eu/en/documents/herbal-report/assessment-report-centella-asiatica-l-urb-herba-revision-1_en.pdf
   - Accessed 2026-12-06. Sections used: 2.3, 3.4, 5.3, 5.5, 5.6, 6.
3. World Health Organization, "WHO monographs on selected medicinal plants", Volume 1, Geneva, 1999, ISBN 92 4 154517 8. Monograph "Herba Centellae" (pp. 77 ff.): Definition, Synonyms, Vernacular names, Contraindications, Posology.
   - https://iris.who.int/handle/10665/42052 (PDF read via https://iris.who.int/server/api/core/bitstreams/6e21eaaa-d157-421d-a136-eb61964de18c/content)
   - Accessed 2026-12-06.
4. Jorge OA, Jorge AD. "Hepatotoxicity associated with the ingestion of Centella asiatica." *Rev Esp Enferm Dig* 2005;97(2):115-24, doi 10.4321/s1130-01082005000200006.
   - Abstract: https://pubmed.ncbi.nlm.nih.gov/15801887/
   - Accessed 2026-12-06 (abstract only).
5. Dantuluri S, North-Lewis P, Karthik SV. "Gotu Kola induced hepatotoxicity in a child - need for caution with alternative remedies." *Dig Liver Dis* 2011;43(6):500, doi 10.1016/j.dld.2010.12.012.
   - https://pubmed.ncbi.nlm.nih.gov/21334992/
   - Accessed 2026-12-06. PubMed has no abstract. The case details come from the HMPC summary in [2].
6. Santos G, Gasca J, Parana R, et al. "Profile of herbal and dietary supplements induced liver injury in Latin America: A systematic review of published reports." *Phytother Res* 2021;35(1):6-19, doi 10.1002/ptr.6746.
   - Abstract: https://pubmed.ncbi.nlm.nih.gov/32525269/
   - Accessed 2026-12-06 (abstract only).
7. EU Register of nutrition and health claims made on foods, European Commission.
   - https://ec.europa.eu/food/food-feed-portal/screen/health-claims/eu-register (dataset read via https://ec.europa.eu/food/food-feed-portal/backend/api/policy-items?foodDomain=nut&authorisationType=nut_auth)
   - Accessed 2026-12-06.
8. Commission Regulation (EU) No 432/2012, recitals (10) and (11), EUR-Lex.
   - https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0432
   - Accessed 2026-12-06.
9. UK Government (DHSC), "On hold health claims on foods from 1 January 2021", spreadsheet "article-13.1-on-hold-health-claims.ods".
   - https://assets.publishing.service.gov.uk/media/5fee177dd3bf7f0897f246dc/article-13.1-on-hold-health-claims.ods
   - Page: https://www.gov.uk/government/publications/on-hold-health-claims-on-foods-from-1-january-2021
   - Accessed 2026-12-06. This is a GB list derived from the EU on-hold claims. Secondary evidence only.

Not accessed:
- ESCOP monograph on Centella (2009): not freely available. It is quoted only through [2].
- NIH LiverTox: I found no separate gotu kola entry.

## Owner approval
- Approved by: — Date: —
