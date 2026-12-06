# Matcha (`matcha`)

## Identity
- Latin / chemical name: *Camellia sinensis* (L.) Kuntze, leaf. The leaves are shade-grown before harvest and stone-ground to a fine powder.
- Form used in BrainZap (powder, extract and its standardisation): whole-leaf matcha powder. It is not an extract and not standardised. Blended or sweetened "matcha" products (with sugar, milk powder and so on) are out of scope.

## Legal status (food supplements, CZ/EU)
- Vyhláška č. 58/2018 Sb.: see legal-status.md
- EU Novel Food catalogue: see legal-status.md
- Conclusion: see legal-status.md

## Numbers
| Field | Value | Source |
|---|---|---|
| caffeineMgPerG.min | 13.27 | [1] (Unno et al. 2018, abroad sample 42, after excluding diluted products) |
| caffeineMgPerG.max | 51.8 | [2] (Ding et al. 2026, cultivar G2: 5.18 %) |
| bulkDensityGPerMl | measured, see measurements.md | measured, see measurements.md |
| mgPerServing (modules) | n/a (base ingredient, not a module) | — |
| ulMgPerDay (modules) | n/a; caffeine limits as in caffeine_anhydrous.md (EFSA 2015) | — |

### Caffeine per source

| # | Study | Samples | Method | Caffeine, mg/g powder |
|---|---|---|---|---|
| [1] | Unno et al. 2018, *Nutrients* | 143 commercial matcha: 76 sold in Japan, 67 sold abroad (Suppl. Tables S1, S2) | HPLC, 280 nm | Japan: 5.95–50.16 (median 37.95). Abroad: 0.85–40.96 (median 25.48). **Excluding the 5 diluted products (see Outliers): 13.27–50.16** |
| [2] | Ding et al. 2026, *Front Nutr* | 6 lab-made matcha from 6 cultivars (green, purple and yellow leaf), 3 batches each, stone-milled | HPLC, Chinese national standard GB/T 8312 | 3.22–5.18 % = **32.2–51.8**. The basis (dry or as-is) is not stated. The green-leaf cultivars alone give 44.4 and 51.8 |
| [3] | Mashaqbeh et al. 2026, *PLoS One* | 1 commercial organic Japanese matcha (Clearspring) | HPLC-UV | **41.8 ± 4.4** ("4.18 ± 0.44% w/w of dry matcha tea powder", stated in the abstract) |
| [4] | Koláčková et al. 2022, *Antioxidants* | 3 commercial matcha | HPLC-DAD, 273 nm, after 30 min extraction in water at 37 °C | **14.1, 15.3, 16.1** (dry matter) |

**Combined min–max (outliers excluded): 13.27–51.8 mg/g**, from 4 independent research groups. With every reported value included, the range is 0.85–51.8 mg/g.

For the calculator only the maximum matters. The highest values across sources are 51.8 [2], 50.16 [1] and 41.8 + 4.4 = 46.2 at one SD [3]. All agree that well-made matcha can approach 50 mg/g.

**This contradicts the expected 20–40 mg/g.**
- The upper end is higher: two independent groups report about 50 mg/g.
- The lower end is lower: about 13–16 mg/g in commercial products sold outside Japan [1] [4].
- The 2023 note's "0.35–0.7 mg per gram" is wrong by about two orders of magnitude.

### Outliers and values not used
- **Diluted or blended products, [1].** Five samples have caffeine below 6 mg/g, and every other component is also low in proportion. These are Japan no. 11 (5.95) and abroad nos. 8 (1.66), 21 (0.85), 22 (3.58) and 51 (4.46). The authors say one of them is "a matcha product containing additives" (main-text sample 3 = Japan no. 11). For the other four this is my inference from the uniformly low values; the authors do not state it. Excluded as not pure matcha.
- **Kika et al. 2024, *Foods* [5].** 3 packages, caffeine "2213.492 µg/g" (≈ 2.2 mg/g). That is 6–20× below every other analysis, and the authors themselves note it is below Koláčková et al. Treated as an outlier and excluded.
- **Toniolo et al. 2025, *Plants* [6].** NMR on Bligh–Dyer phases: 472.53, 386.6 and 260.28 mg/100 g (≈ 2.6–4.7 mg/g) for grade 1, grade 4 and food grade. The extraction partitions the sample into phases, so this is probably not total caffeine. Excluded. It does support the trend that ceremonial grades contain more caffeine than food grade.
- **Jakubczyk et al. 2024, *Foods* [7].** 11 matcha, reported as 826.23–7313.22 mg/L of infusion (1.75 g in 100 mL). Converted, that would be about 47–418 mg/g. The upper part is physically implausible, and the abstract and results give different minima (823.23 vs 826.23). **Unclear, unit problem; not used.**
- **Koláčková et al. 2020, *Plant Foods Hum Nutr* [8].** Reported as 14.4–34.1 mg/g, but only as quoted by [5] and [7]. The PubMed abstract gives no caffeine figure, and the full text is paywalled. **Unclear: not verified in the primary source; not used for the bounds.** It lies inside the combined range anyway.
- **Method note on [4].** Koláčková 2022 extracted caffeine with water at 37 °C. This may not recover all caffeine, so its 14–16 mg/g may underestimate the content. It is kept as the low end because it is a direct measurement of commercial products.

## Safety
- Matcha's safety profile for BrainZap is driven by its caffeine. Apply the caffeine_anhydrous.md mapping to the same flags, using EFSA 2015 (200 mg single dose, 400 mg/day, 200 mg/day in pregnancy or lactation, 3 mg/kg bw/day for under-18s).
- **Catechins.** EFSA [9]: "catechins from green tea infusions and similar drinks are generally safe. When taken as food supplements, however, catechin doses at or above 800 mg/day may pose health concerns."
  - The same page says "doses of EGCG at 800 mg/day may be associated with initial signs of liver damage". It also says the experts "were unable to identify a safe dose".
  - The highest EGCG content in the 143 samples of [1] is 88.23 mg/g. This is from Tables S1/S2.
  - The calculator assumes the upper bound of 51.8 mg/g caffeine. So the most matcha it would allow for 400 mg caffeine is 400 / 51.8 ≈ 7.7 g.
  - At 88.23 mg/g, 7.7 g of matcha contains about 680 mg EGCG, which is below 800 mg/day. This is my calculation.
  - If the max caffeine value were lowered, this margin shrinks: below about 44 mg/g, 400 mg caffeine could mean more than 800 mg EGCG. **Owner to note** when setting the max.
- Contraindications (map to screening flags):
  - pregnancy_or_breastfeeding: as for caffeine (EFSA 200 mg/day from all sources).
  - under_18: as for caffeine.
  - heart_or_blood_pressure: as for caffeine.
  - medication: as for caffeine (CYP1A2 interactions, see caffeine_anhydrous.md [9]).
- Interactions: in addition to the caffeine interactions, one rat study [3] found that repeated matcha dosing increased the half-life of the beta-blocker nadolol, from 4.0 ± 1.6 h to 7.7 ± 4.2 h. The authors say clinical relevance is not established. This is animal data only and supports the medication flag.

## Claims we may print
- **Authorised EU claims: none.**
- The EU Register [10] has no authorised claim for green tea, *Camellia sinensis* or matcha. The entries found are all Non-authorised, for example:
  - "Black tea helps you to focus attention" (Art. 13(5), black tea from *Camellia sinensis*);
  - "Helps to burn fat" (Art. 13(5), guarana + green tea extracts);
  - several antioxidant and weight claims for green tea flavonoids.
- Botanical Art. 13(1) claims that are "on hold" do not appear in the public register search. **We print no matcha health claims.** The caffeine claims are also non-authorised (see caffeine_anhydrous.md).

## Sources
1. Unno K, Furushima D, Hamamoto S, et al. "Stress-Reducing Function of Matcha Green Tea in Animal Experiments and Clinical Trials." *Nutrients* 2018;10(10):1468, doi 10.3390/nu10101468.
   - Main text Table 2 and Supplementary Tables S1 ("Components of matcha marketed in Japan (mg/g)") and S2 ("Components in matcha marketed in abroads (mg/g)").
   - https://pmc.ncbi.nlm.nih.gov/articles/PMC6213777/; full text and supplement read via Europe PMC: https://www.ebi.ac.uk/europepmc/webservices/rest/PMC6213777/fullTextXML and https://www.ebi.ac.uk/europepmc/webservices/rest/PMC6213777/supplementaryFiles
   - Accessed 2026-12-06.
2. Ding S, Liu D, Liu H, et al. "Metabolic characteristics and chemical basis of matcha from cultivars with different leaf colors." *Front Nutr* 2026;13:1951952, doi 10.3389/fnut.2026.1951952, Table 1.
   - https://pmc.ncbi.nlm.nih.gov/articles/PMC13724418/ (read via Europe PMC full-text XML)
   - Accessed 2026-12-06.
3. Mashaqbeh ET, El-Elimat T, Alshogran OY, et al. "Effects of matcha green tea on the pharmacokinetics of nadolol in rats." *PLoS One* 2026;21(2):e0342857, doi 10.1371/journal.pone.0342857.
   - https://pmc.ncbi.nlm.nih.gov/articles/PMC12904406/ (caffeine value also in the PubMed abstract, PMID 41686841)
   - Accessed 2026-12-06.
4. Koláčková T, Sumczynski D, Minařík A, Yalçin E, Orsavová J. "The Effect of In Vitro Digestion on Matcha Tea (Camellia sinensis) Active Components and Antioxidant Activity." *Antioxidants* 2022;11(5):889, doi 10.3390/antiox11050889, Table 3.
   - https://pmc.ncbi.nlm.nih.gov/articles/PMC9137484/
   - Accessed 2026-12-06.
5. Kika J, Jakubczyk K, Ligenza A, et al. "Matcha Green Tea: Chemical Composition, Phenolic Acids, Caffeine and Fatty Acid Profile." *Foods* 2024;13(8):1167, doi 10.3390/foods13081167.
   - https://pmc.ncbi.nlm.nih.gov/articles/PMC11049459/
   - Accessed 2026-12-06.
6. Toniolo C, Patriarca A, De Vita D, Santi L, Sciubba F. "A Comparative Multianalytical Approach to the Characterization of Different Grades of Matcha Tea (Camellia sinensis (L.) Kuntze)." *Plants* 2025;14(11):1631, doi 10.3390/plants14111631.
   - https://pmc.ncbi.nlm.nih.gov/articles/PMC12157965/ (read via Europe PMC full-text XML)
   - Accessed 2026-12-06.
7. Jakubczyk K, Szymczykowska K, Kika J, et al. "Exploring the Influence of Origin, Harvest Time, and Cultivation Method on Antioxidant Capacity and Bioactive Compounds of Matcha Teas." *Foods* 2024;13(8):1270, doi 10.3390/foods13081270.
   - https://pmc.ncbi.nlm.nih.gov/articles/PMC11048880/
   - Accessed 2026-12-06.
8. Koláčková T, Kolofiková K, Sytařová I, Snopek L, Sumczynski D, Orsavová J. "Matcha Tea: Analysis of Nutritional Composition, Phenolics and Antioxidant Activity." *Plant Foods Hum Nutr* 2020;75(1):48-53, doi 10.1007/s11130-019-00777-z.
   - Abstract only: https://pubmed.ncbi.nlm.nih.gov/31832980/
   - Accessed 2026-12-06.
9. "EFSA assesses safety of green tea catechins", EFSA news, 18 April 2018.
   - https://www.efsa.europa.eu/en/press/news/180418
   - Accessed 2026-12-06.
10. EU Register of nutrition and health claims made on foods, European Commission.
    - https://ec.europa.eu/food/food-feed-portal/screen/health-claims/eu-register (dataset read via https://ec.europa.eu/food/food-feed-portal/backend/api/policy-items?foodDomain=nut&authorisationType=nut_auth)
    - Accessed 2026-12-06.

## Owner approval
- Approved by: — Date: —
