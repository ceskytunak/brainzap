# Bulk density of BrainZap powders (published values)

Desk research for the calculator's `bulkDensityGPerMl`. All sources accessed 2026-12-06.

- **What we want:** loose or poured bulk density in g/ml, which USP <616> and Ph. Eur. 2.9.34 call "bulk density". We do not want tapped density.
- **Why the low end:** the capsule-fit check is safer when it assumes a powder takes more volume. Each proposed value is therefore at or near the low end of the loose bulk-density range from usable sources.

## Summary

| Ingredient | Draft guess | Loose bulk density range (usable sources) | Proposed value | Sources (usable) | Confidence |
|---|---|---|---|---|---|
| `caffeine_anhydrous` | 0.40 | 0.22–0.36 g/ml (point values); one supplier spec allows 0.2–0.8 | **0.22** | 3 | medium |
| `matcha` | 0.35 | 0.25–0.35 g/ml | **0.25** | 2 | low |
| `guarana` | 0.50 | 0.30–0.70 g/ml (all are extracts or spray-dried powders; no current spec for plain seed powder) | **0.30** | 3 | low |
| `beetroot` (filler) | 0.55 | 0.35–0.65 g/ml | **0.35** | 3 | medium |
| `panax_ginseng` root powder | 0.45 | 0.30–0.60 g/ml | **0.30** | 2 | low |
| `panax_ginseng` dry extract | (same as root) | 0.30–0.80 g/ml | **0.30** (same as root is acceptable) | 4 | low |
| `bacopa` herb powder | 0.50 | no herb-powder data found; extracts 0.30–0.65 g/ml | **0.30** (proxy from extracts) | 2 (extracts only) | low |

**Reading the table**
- "Usable" means I read the figure on the source page or document myself.
- Figures seen only in search-engine snippets, where the page itself would not load, are listed under each ingredient as *unverified*. They are not counted.
- No pharmacopoeia or official monograph that I found gives a bulk-density value for any of these materials. USP <616> and Ph. Eur. 2.9.34 only define the method.
- Most of the numbers are supplier specification ranges, which are wide on purpose. They are not measurements.

**Consequence for the calculator.** All six proposed values are lower than the draft guesses. The biggest change is caffeine, from 0.40 to 0.22. At 0.22 g/ml, a size 00 capsule (0.95 ml, see `capsules.md`) holds about 209 mg of loose caffeine. At 0.40 g/ml it would hold about 380 mg.

---

## caffeine_anhydrous

**Proposed value: 0.22 g/ml.** Confidence: **medium**.

- Two independent pharma-grade chemical suppliers, Scharlab and Merck, give ~220 kg/m³ (Merck's figure was seen only in a search snippet).
- Cambridge Commodities' own spec history also shows 0.22 g/ml as its original figure.
- The one higher value (0.36 g/ml) is from a laboratory-reagent SDS that does not state the grade.
- Crystalline caffeine is fluffy and needle-like and is known to be poorly flowing, so a low loose density is plausible.
- Granular or "DC" caffeine grades sold for direct compression are probably denser. I found no published number for them, so none is given here.

### Sources

1. **Scharlab, "CA0150 Caffeine anhydrous, Pharmpur®, Ph Eur, BP, USP — Technical Data Sheet"**, version 2023.9.13.
   - URL: https://www.scharlabchina.com/documents/TDS/CA0150_TDS_EN.pdf
   - Quoted: "Bulk density: ~ 220 kg/m3" (= 0.22 g/ml); "Spec. Density: 1,23 g/cm3"; "Appearance: floury powder, white".
   - Loss on drying (105 °C): "max. 0,5 %".
   - Bulk vs tapped: labelled bulk density. The method is not stated.
   - Particle size: not stated.
2. **Cambridge Commodities Ltd, "Product Technical Dossier — Coffeine® Caffeine Anhydrous (Natural) from coffee beans", product code P0359, version 8.**
   - URL: https://www.cambridgecommodities.com/ugc-1/pdfs/spec-0359.pdf
   - Quoted spec: "Bulk Density 0.2-0.8 g/ml"; "Sieve Analysis % passed Min 95% Pass 40 Mesh"; "Loss on Drying Max 0.5%".
   - Change history: v4 "Changed Bulk from 0.22g/ml to 0.35 -0.45 g/ ml". Later, v6 changed the "bulk density from 0.35 -0.45 g/ ml to 0.2-0.8 g/ml".
   - Bulk vs tapped: labelled bulk density. The method is not stated.
   - The current 0.2–0.8 range is too wide to use. The earlier values (0.22 g/ml, then 0.35–0.45 g/ml) are informative.
3. **PANREAC QUIMICA S.L.U. (ITW Reagents), Safety Data Sheet "Coffein", article no. 2833, version 6.07, printed 15.07.2025** (German). Served by the Stölzle lab shop.
   - URL: https://www.labshop.stoelzle.com/H365/DWN/sds_142833_de.pdf
   - Quoted: "Schüttdichte: 360 kg/m³" (= 0.36 g/ml).
   - Grade (anhydrous, Ph. Eur.) and particle size are not stated. The SDS names the use as "Laborchemikalien" (laboratory chemicals).

### Unverified (search snippet only, not counted)

- **Merck / MilliporeSigma, Caffeine EMPROVE® ESSENTIAL Ph Eur, BP, USP, cat. no. 102584.**
  - URL: https://www.merckmillipore.com/INTL/en/product/Caffeine,MDA_CHEM-102584
  - The search snippet showed "Bulk density 220 kg/m3". The page timed out when fetched.
  - This figure agrees with Scharlab.

### Rejected

- **"Density 1.23 g/ml"** in many catalogues (e.g. Thomas Scientific). This is the true crystal density, not bulk density.
- **Skemman thesis "Development of caffeine tablets exhibiting similar dissolution profile to reference tablets"**, https://skemman.is/bitstream/1946/43700/1/
  - The search snippet gives bulk 0.488 and tapped 0.714, labelled "mg/mL".
  - It appears to be a *tablet blend*, not pure caffeine, and the PDF could not be fetched (HTTP 403).
- **Seppälä K. et al., "Development of a New Method to Get a Reliable Powder Flow Characteristics Using Only 1 to 2 g of Powder", AAPS PharmSciTech 2010;11(1):402–408, doi:10.1208/s12249-010-9397-9.**
  - URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC2850467
  - Uses caffeine (Ph. Eur., 5–50 µm) as a poorly flowing model drug. It reports only Carr's index (17.4 %), not the densities, so it gives no usable g/ml.

---

## matcha

**Proposed value: 0.25 g/ml.** Confidence: **low**.

- Only two supplier pages give a loose bulk density, and both are Chinese bulk-matcha manufacturers. No peer-reviewed paper with a number was found.
- A Journal of Tea Science study (doi:10.13305/j.cnki.jts.2019.04.012) reports only qualitatively that bulk density *falls* as matcha gets finer.
- Matcha is very fine (around 10–20 µm when stone-milled) and cohesive. It packs loosely, so the low end of the 0.25–0.35 range is reasonable.

### Sources

1. **Wellgreen (Xi'an Wellgreen Technology), "Bulk Organic Matcha Green Tea Powder"**, product page with CoA table.
   - URL: https://www.wellgreenherb.com/organic-products/bulk-organic-matcha-green-tea-powder
   - Quoted: "Bulk Density, g/L — Free Flow: 250-350g/L", result 305 g/L, method "GB/T18798.5-2013". This equals 0.25–0.35 g/ml, with the lot at 0.305 g/ml.
   - Bulk vs tapped: free-flow, i.e. loose.
   - Particle size: "MT95% through 200 mesh", "MT50% through 3000 mesh".
   - Moisture: "≤ 6.0%", result 4.19 % (3 h at 105 °C).
2. **Botanical Cube Inc., "Matcha Green Tea Powder"**, product page with spec table.
   - URL: https://www.botanicalcube.com/food-and-drinks-additives/matcha-green-tea-powder.html
   - Quoted: "Bulk Density — Slack Density — 0.35g/ml — USP616". "Slack" means loose (poured).
   - Particle size: "95% Through 800 Mesh" (CP2015). The same page also says "80–500 mesh or Customized", which is inconsistent.
   - Moisture: "≤5%", result 3.24 % (105 °C, 4 h).

### Weak / not counted

- **ChefSolver, "Matcha Powder: mL to Grams Conversion"**, https://chefsolver.com/en/convert/matcha_powder/ml-to-grams/
  - A consumer conversion tool. Seen in the search snippet: 0.40 g/ml, and 100 ml loose = 50–60 g.
  - Not a lab measurement. Mentioned only because it shows that culinary matcha can be denser than the two specs above.
- **Cambridge Commodities Inc., "Organic Matcha Green Tea Powder" spec sheet (OGM)**, https://us.cambridgecommodities.com/ugc-1/1/4/151/spec_sheet.pdf
  - Read in full. It gives no bulk density, only moisture (3.34 %).

---

## guarana

**Proposed value: 0.30 g/ml.** Confidence: **low**.

- Every usable figure is for guarana **extract** (4 % caffeine, 4:1) or spray-dried guarana powder.
- The one spec for **plain seed powder** (Cambridge Commodities P07385) *used to* state 0.3–0.7 g/ml. The current version 9 no longer lists a bulk density.
- The low end, 0.30 g/ml, is the same across three independent sheets.
- Ground seed powder is a coarser, woody, starchy material. It is probably not lighter than the extracts, but I have no number to show that.

### Sources

1. **Cambridge Commodities Ltd, "Product Technical Dossier — Guarana Seed Powder", product code P07385, version 9.**
   - URL: https://www.cambridgecommodities.com/ugc-1/pdfs/spec-07385.pdf
   - Current spec: "Sieve Analysis % passed 100% through 80 mesh"; "Loss on Drying Max 10%"; "Assay Caffeine Min 3%". There is **no bulk density line**.
   - Change history, v3: "Added maltodextrin as a compound ingredient. Changed ash to max 10%, bulk density 0.3-0.7g/ml".
   - So the historical 0.3–0.7 g/ml applied to a version that contained maltodextrin. It is not counted in the range.
2. **Total Ingredients, "Guarana Seed Extract 4% Caffeine By HPLC"**, spec TH/SP/FGX/028.
   - URL: https://total-ingredients.com/products/guarana-seed-extract-4-caffeine-by-hplc
   - Quoted: bulk density "In Between 0.30 to 0.60 g/ml" (USP <616>); tapped density "In Between 0.40 to 0.80 g/ml" (USP <616>).
   - Particle size: "NLT 95% pass through 60 mesh".
   - Loss on drying: "Not more than 10.0%".
3. **BaseBulk, "Guarana Extract 4:1 Bulk Powder"**, CoA table.
   - URL: https://basebulk.com/plant-extracts/guarana-extract-4-1/
   - Quoted: untapped bulk density "Between 0.30 to 0.60 g/mL", result "0.40 g/mL"; tapped "Between 0.40 to 0.90 g/mL", result "0.81 g/mL".
   - Particle size: "NLT 100% passing through" 60 mesh.
   - Loss on drying: "Not more than 5.0% w/w", result 0.12 %.
4. **New Açaí Amazonas, "Bulk Guaraná Powder & Extract Supplier USA — 5–50% Caffeine"**.
   - URL: https://newacaiamazonas.com/bulk-guarana-powder-extract.html
   - Quoted: "Bulk density 500 – 700 g/L" (= 0.50–0.70 g/ml), in a table headed "Organic guaraná seed powder and extract". The table does not say which form it applies to.
   - Moisture: "≤ 6.0%". Mesh is not stated.

### Unverified (search snippet only, not counted)

- **Knowde TDS, New Açaí Amazonas "Organic Guarana Juice Powder 22% Caffeine"**: 550–700 g/L. The page returned HTTP 403.
  - URL: https://www.knowde.com/stores/new-acai-amazonas/products/new-acai-amazonas-llc-organic-guarana-juice-powder-22-caffeine-995066
- **Nutrifena, spray-dried guarana extract (with maltodextrin)**: 0.40–0.60 g/ml.
  - URL: https://nutrifena.com/products/guarana-extract-powder
- **Green Jeeva, guarana extract 22 % caffeine**: 0.30–0.60 g/ml (USP <616>, ≥95 % through 80 mesh). The page itself puts the spec behind a login.
  - URL: https://greenjeeva.com/product/guarana-extract-powder-22-caffeine/3658

---

## beetroot (filler)

**Proposed value: 0.35 g/ml.** Confidence: **medium**.

- One peer-reviewed loose value range exists: Ermis & Özkan, 0.35–0.39 across three drying methods. It is for *sugar* beet (same species, *Beta vulgaris*), not red beetroot.
- Two supplier specs for red beetroot powder give 0.45–0.65 g/ml.
- The low end, 0.35, covers ordinary air-dried and freeze-dried whole-root powder.
- **Why low is also right for the filler:** if the calculator sizes the filler by volume, a low density means fewer grams of filler are proposed. That can only under-fill a capsule, never over-fill it.

### Sources

1. **Ermis E., Özkan M. "Sugar beet powder production using different drying methods, characterization and influence on sensory quality of cocoa-hazelnut cream." *J Food Sci Technol* 2021;58(6):2068–2077. doi:10.1007/s13197-020-04715-9.**
   - URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC8076397/
   - Table 2 bulk density:
     - oven-dried 0.39 ± 0.05
     - freeze-dried 0.35 ± 0.04
     - spray-dried 0.39 ± 0.02
   - Table 2 tapped density:
     - oven-dried 0.65 ± 0.07
     - freeze-dried 0.56 ± 0.07
     - spray-dried 0.79 ± 0.06
   - Units: the table gives no unit for bulk density and labels tapped density "kg/m³". From the magnitudes, both are clearly g/ml. The units are my inference.
   - Method: "The mass of powder filled into 10 mL graduated cylinder was weighed" for loose density. Tapped: "manually tapped until there was no further change in volume".
   - Particle size: "powder fractions blow [below] 500 μm".
   - Moisture: 1.31–5.01 %.
2. **Source86, "Bulk Beetroot Powder"**, product spec page.
   - URL: https://source86.com/bulk-ingredients/bulk-beetroot-powder/
   - Quoted: "0.45 to 0.65 g/mL for air-dried; 0.40 to 0.55 g/mL for juice powder".
   - Mesh: "95% through 80 mesh" for both forms.
   - Moisture: "12.0% maximum for air-dried; 7.0% maximum for juice powder".
   - Tapped density: not given.
3. **Jiuyuan Bio, "Organic Beet Root Juice Powder"**, CoA batch OCJYTCZF260116 (16 Jan 2026).
   - URL: https://www.jiuyuanbio.com/fruit-and-vegetable-powder/organic-beetroot-powder.html
   - Quoted: bulk density "0.45~0.65 g/cc", result "0.54 g/cc", method "Density Meter".
   - Mesh: "100%pass 80mesh".
   - Loss on drying: "NMT5.0%", result 3.61 %.
   - Juice-based (concentrate ≥65° Brix). No carrier is stated.

### Excluded

- **Chaudhary V., Kumar V. "Study on Drying and Rehydration Characteristics of Tray Dried Beetroot (Beta vulgaris L.) and Functional Properties of its Powder." *Chem Sci Rev Lett* 2020;9(33):98–108. doi:10.37273/chesci.CS082050061.**
  - URL: https://chesci.com/wp-content/uploads/2020/03/15_CS082050061_p98-108.pdf
  - Reports "0.75 – 0.96 g/cm3" (tray-dried at 60 °C, 60 mesh).
  - **These are tapped values.** The method fills a 5 ml cylinder "by constant tapping until there was no further change in volume", and the formula divides by "Volume of sample after tapping".
  - Useful as a tapped upper bound only.
- **Bunkar D.S. et al. "Development of production technology for preparation of beetroot powder using different drying methods." *Annals of Phytomedicine* 2020;9(2):293–301. doi:10.21276/ap.2020.9.2.29.**
  - URL: http://www.ukaazpublications.com/publications/wp-content/uploads/2021/01/Vol9_No2_29.pdf
  - Table 3, loose density (100 ml cylinder, free flow):
    - sun-dried 0.1699
    - tray-dried at 40 °C 0.1689
    - tray-dried at 50 °C 0.1855
    - tray-dried at 60 °C 0.1836
    - lyophilised 0.1543 g/cm³
  - Tapped values are almost the same (0.165–0.198). They are not plausible next to every other source: a Hausner ratio of about 1.05 for a fine vegetable powder is unlikely.
  - Treated as an outlier and not used.
- **Foam-mat or spray-dried beetroot *juice* drink powders with maltodextrin** (e.g. Hajiaghaei & Sharifi 2021; Bahriye et al., *Food Sci Nutr* 2023, doi:10.1002/fsn3.3621). These are carrier-based instant powders, not the whole-root filler.

### Unverified (search snippet only, not counted)

- **"Effects of UV-C irradiation on the physicochemical properties of freeze-dried beetroot (Beta vulgaris) powder"**, *Sustainable Food Technology* (RSC) 2025.
  - URL: https://pubs.rsc.org/en/content/articlehtml/2025/fb/d5fb00126a
  - The snippet gives loose density ~0.31 g/cm³ untreated and ~0.40 after UV-C. The page returned HTTP 403.
  - If confirmed, freeze-dried beetroot can go slightly below 0.35.

---

## panax_ginseng

**Proposed value: 0.30 g/ml for the root powder, and 0.30 g/ml for the extract.** Confidence: **low**.

- I found **no spec sheet with a bulk density for plain *Panax ginseng* root powder.**
- The closest data points:
  - A US spec for *American* ginseng (*P. quinquefolius*) root powder: 0.30–0.60 g/ml.
  - A peer-reviewed measurement of freeze-dried superfine *P. ginseng* whole-root powder: 0.45–0.47 g/ml.
- **Extract.** Supplier specs for dry extracts span 0.30–0.80 g/ml, and single lot results are 0.52–0.54. The calculator's assumption that the extract has the same density as the root powder is acceptable at 0.30. The available low ends are the same (0.30), and extracts are, if anything, slightly denser.
- One Naturex sheet (unverified) goes down to 0.26.

### Sources: root powder

1. **Dairyland Management LLC, "Specification Sheet — American Ginseng Powder"**, *Panax quinquefolius*, plant part root, solvent "None".
   - URL: https://ss3-production-public.s3.amazonaws.com/seller-document/2444/1A6D2A3BEFD6E3463581609903FF0128.pdf
   - Quoted: "Bulk Density 30-60g/100ml USP<616>" (= 0.30–0.60 g/ml).
   - Particle size: "100% pass 80 mesh".
   - Loss on drying: "≤7.0%".
   - **Different species.**
2. **Sun M., Li K., Zhang Y., Li J., Dou D., Gong X., Li Z. "Optimization of the Homogenization Process of Ginseng Superfine Powder to Improve Its Powder Characteristics and Bioavailability." *Foods* 2024;13(20):3332. doi:10.3390/foods13203332.**
   - URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC11508058/
   - Table 6, bulk density:
     - P-1 471.49 ± 20.81
     - P-2 453.53 ± 11.88
     - P-3 452.79 ± 19.33 mg/ml (= 0.45–0.47 g/ml)
   - Table 6, tap density: 615.76, 572.57, 552.88 mg/ml.
   - Method: powder "filled into a 100 mL graduated cylinder" for loose density. Tapped "more than 100 times until the volume … stabilized".
   - Material: 6-year cultivated *P. ginseng* root, colloid-milled to a pulp, homogenised and freeze-dried. The D97 particle size is roughly 24–130 µm, and the paper's labels for it are inconsistent.
   - Moisture: not reported.
   - This is a superfine, processed root powder, not ordinary milled dried root.
   - No unprocessed control was measured.

### Sources: dry extract

3. **Botanical Cube Inc., "Panax Ginseng Powder"** (water/ethanol root extract).
   - URL: https://www.botanicalcube.com/daily-care-and-cosmetics-ingredients/panax-ginseng-powder-bulk.html
   - Quoted: "Slack Density 0.54 g/ml, USP616". "Slack" means loose (poured).
   - Mesh: "95% Through 80 Mesh".
   - Moisture: ≤5 %, result 2.33 %.
4. **Lianyungang Kaiyu / Jiangsu Khonor Chemicals, "Ginseng Extract" TDS** (*Panax ginseng* root, 10:1 / 20:1). Served on ChemicalBook.
   - URL: https://www.chemicalbook.com/ProductDetail_EN_ginseng-extract_3702648.htm
   - Quoted: "Bulk density 0.45–0.75 g/ml".
   - Mesh: "95% pass 80 mesh".
   - Loss on drying: "≤ 5.0%".
5. **BaseBulk, "Korean Ginseng Root Extract 35:1 Bulk Powder"**.
   - URL: https://basebulk.com/plant-extracts/korean-ginseng-root-extract-35-1/
   - Quoted: bulk density (untapped) "0.3–0.6 g/ml"; tapped "0.5–0.9 g/ml".
   - Mesh: "95% pass 80 mesh".
   - Loss on drying: "≤5.0%", result 3.15 %.
6. **HRMN (supplier PDF), "Korean Ginseng Extract"**, *Panax ginseng*, batch HN/GE/202312108, made Dec 2023.
   - URL: https://cdn.shopify.com/s/files/1/0715/2209/1320/files/HRMN_Ginseng_Powder.pdf
   - Quoted: "Bulk Density 40-80 g/100mL" (= 0.40–0.80 g/ml), in-house method.
   - Sieve: "90% through 80 mesh".
   - Moisture: "< 10.0%", result 3.72 %.

### Unverified (search snippet only, not counted)

These are Knowde TDS pages, which returned HTTP 403:
- **Naturex "Organic Panax Ginseng Root PE 8-12%"**: 0.26–0.46 g/ml (graduated cylinder).
  - URL: https://www.knowde.com/stores/givaudan-naturex/products/naturex-organic-panax-ginseng-root-pe-8-12-dcn50190
- **Naturex "Panax Ginseng Root PE 2% WS"**: 0.40–0.60 g/ml.
  - URL: https://www.knowde.com:443/stores/givaudan-naturex/products/naturex-panax-ginseng-root-pe-2-ws-qf-dc240208
- **Herb Green Health "Panax Ginseng Root Powder Extract 10%"**: 0.37–0.60 g/ml; tapped 0.55–0.90 g/ml.
  - URL: https://www.knowde.com/stores/herb-green-health/products/herb-green-health-panax-ginseng-root-powder-extract-10-hplc

### Not usable

- **Seo C.-H. et al. "Quality Characteristics of Korean Red Ginseng Powder on Pulverizing Methods." *J Ginseng Res* 2002;26(2):79–84. doi:10.5142/JGR.2002.26.2.079.**
  - Measured loose and tapped bulk density, but the abstract gives no numbers. The full text was not available.
- **Jeong H. et al., *Foods* 2020;9(2):223** (doi:10.3390/foods9020223) and **Choi H.J. et al., *Food Eng Prog* 2017;21(3):225** (doi:10.13050/foodengprog.2017.21.3.225).
  - Ginseng powders milled to different particle sizes. They report particle size only, not density.

---

## bacopa

**Proposed value: 0.30 g/ml (proxy).** Confidence: **low**.

- **I found no usable bulk-density figure for plain *Bacopa monnieri* herb or leaf powder.**
  - Bulk herb-powder sellers (Naturevibe, Medikonda, Jairam Dass, Windson) give mesh but no density.
- The only figures are for **standardised extracts**: about 0.30–0.65 g/ml loose and 0.40–0.80 g/ml tapped.
- A milled leafy aerial herb is typically fluffier than a spray-dried extract. The true value for herb powder could therefore be *below* 0.30.
- This is the strongest case for the owner to measure.

### Sources (extracts only)

1. **A&A Pharmachem, "Bacopa Monnieri Extract"** (offered as 45 %, 50 %, 55 % and 10:1).
   - URL: https://aapharmachem.com/herbal-botanical-extracts/bacopa-monnieri-extract
   - Quoted: "Bulk Density (Un-Tapped): NLT 0.34 g/ml"; "Bulk Density (Tapped): NLT 0.43 g/ml".
   - Particle size: "95% through 40 mesh".
   - Loss on drying: "< 5.0%".
2. **Phyto Life Sciences (bioyve.com), "Bacopa Extract (Bacosides 20% - 50%)"**, standard release criteria.
   - URL: https://www.bioyve.com/bacopa-extract/
   - Quoted: "Bulk Density: 0.40 g/ml – 0.65 g/ml"; "Tapped Density: 0.55 g/ml – 0.80 g/ml".
   - Particle size: "95% pass through 80 Mesh".
   - Loss on drying: "Less than 5.0% w/w".
   - The page also lists an "Organic Bacopa Powder (Raw)", but it does not say whether these criteria apply to it.

### Unverified (search snippet only, not counted)

- **Total Ingredients, "Bacopa Monnieri Extract 20% Bacopasides"**: 0.30–0.60 g/ml; tapped 0.40–0.80 g/ml (USP <616>). The page returned 404.
  - URL: https://total-ingredients.com/products/bacopa-monnieri-extract-20-bacopasides
- **BioWay, "Bacopa Monnieri Extract Powder"**: 40–60 g/100 ml, lot 56.67 g/100 ml (USP <616>).
  - URL: https://www.biowaynutrition.com/bacopa-monnieri-extract-powder-product/
- **Kosnature, "Bacopa Monnieri Extract Powder / Bacopa Monnieri leaf powder"**: 0.50–0.68 g/ml (Ph. Eur. 2.9.9 cited). The page returned 403, so it is unclear whether this is the leaf powder.
  - URL: https://www.kosnature.com/product/bacopa-monnieri-extract/

### Rejected

- **Ashraf A.B. et al. "Formulation and Evaluation of Herbal Dosage Forms Utilizing Brahmi." *Int J Pharm Sci* 2026;4(7):4162–4176. doi:10.5281/zenodo.21471195.**
  - URL: https://www.ijpsjournal.com/article/formulation-and-evaluation-of-herbal-dosage-forms-utilizing-brahmi
  - Reports loose 0.43–0.45 g/ml and tapped 0.51–0.55 g/ml. These are for tablet *blends* with excipients, not plain Brahmi powder.
- **A search hit for "*B. aristata* root powder", 0.61 g/cm³ (PMC11395431).** *Berberis aristata* is a different plant, not *Bacopa*.

---

## Caveats

1. **Supplier variability is large.**
   - Spec ranges commonly span 2× (0.30–0.60) or more.
   - Cambridge Commodities widened its caffeine spec from 0.35–0.45 to 0.2–0.8 g/ml. That shows a spec range is a shipping tolerance, not a property of the material.
   - Bulk density depends on:
     - milling and mesh (finer herbal powders are usually *lighter* when loose);
     - drying method (freeze-dried is lighter than air-dried, which is lighter than spray-dried with a carrier);
     - carriers such as maltodextrin;
     - moisture;
     - how the cylinder is filled.
   - The owner's actual bags can sit anywhere in these ranges.
2. **Extracts are not herb powders.** For guarana, bacopa and the ginseng extract, most numbers are for extracts. The calculator's raw powders may be lighter (bacopa leaf) or differ in other ways.
3. **Most sources are specifications, not measurements.** Only Ermis & Özkan (sugar beet) and Sun et al. (ginseng superfine) are peer-reviewed measurements of a relevant material. Neither is exactly the product BrainZap will use.
4. **Loose and tapped density differ by 20–60 %.** The tapped values found here are 1.2–2× the loose ones (Hausner ratio 1.2–2.0). Some papers label tapped density as "bulk density"; Chaudhary & Kumar is one example. Always check the method.
5. **The Task 3 protocol is not a pure loose measurement.**
   - `docs/superpowers/plans/2026-12-06-brainzap-content.md`, Task 3 says: "Tap it on the table 10 times, top up to 10 ml, tap 10 times again".
   - That gives a *partially tapped* density, which will read higher than the loose values in this file.
   - That can be right for the calculator: hand-filled or tray-filled capsules are tamped, so the powder really does pack denser than poured. But the owner's measured values and these literature values are then not directly comparable.
   - Either:
     - (a) keep the protocol and treat this file only as a sanity range, or
     - (b) add a "pour, level, weigh, no tapping" reading next to it.
6. **Why the owner may still want to measure.**
   - For the actual caffeine powder and bacopa herb powder, published data is thin and supplier-dependent.
   - A 10 ml syringe and 0.01 g scales take about 15 minutes per powder.
   - Measuring removes a 2× uncertainty that literature cannot narrow.
   - The highest-value measurements are, in order:
     1. caffeine (largest change from the draft, and the safety-relevant ingredient);
     2. bacopa (no herb-powder data at all);
     3. matcha and guarana.

## Owner decision (2026-12-06)

- The calculator stays at **at most 3 capsules per serving**.
- Use **mid-range** published values, because hand-filled capsules get tamped. The owner's own measurement protocol is tapped too.
  - caffeine_anhydrous 0.29
  - panax_ginseng 0.45
  - beetroot 0.50
  - matcha 0.30
  - guarana 0.50
  - bacopa 0.45
- These values affect capsule fit only, never the dose.
- With these values the default blend (ginseng 600 mg) fits in 2–3 size 00 capsules at every weight and mode.
