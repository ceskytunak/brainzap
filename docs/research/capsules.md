# Capsule volumes (size 0 and size 00)

Task 3, Step 1. Volumes are taken from capsule manufacturer size charts. All accessed 2026-12-06.

## Values

| Size | Chart 1: Vcaps® (HPMC) | Chart 2: Capsule Bottles factsheet (all polymers) |
|---|---|---|
| 0 | 0.68 ml | 0.68 ml |
| 00 | **0.95 ml** | **0.91 ml** |

- **Size 0 = 0.68 ml.** Both charts agree, and so does the expected value.
- **Size 00 differs between the two charts: 0.95 ml or 0.91 ml.** Both charts come from Capsugel (now a Lonza brand).
  - Chart 1 is specific to Vcaps® hypromellose capsules.
  - Chart 2 is a single "Capsule volume" row covering the ConiSnap® gelatin and Vcaps® Plus capsules offered in the bottles.
  - The expected 0.95 ml matches Chart 1 only.
- **Owner decision: which size 00 value to use.** 0.95 ml is the larger value. If the calculator derives caffeine per capsule from volume × bulk density, the larger volume gives a higher caffeine estimate per capsule, which is the conservative direction. Please confirm this against the calculator logic.

## Charts

1. **"Vcaps® Capsule Size Information"**, Capsugel, "Last Update: April 2013".
   - Row "Volume in ml": 00 = 0.95, 0el = 0.78, 0 = 0.68, 1 = 0.50, 2 = 0.37, 3 = 0.30, 4 = 0.21.
   - Capacity at 1 g/ml powder density: 00 = 950 mg, 0 = 680 mg.
   - Original URL: https://www.capsugel.com/cpsl-web/kc/library/Capsugel_Vcaps_Sizing_Information_1.pdf. On 2026-12-06 it returned HTTP 404.
   - Read from the Internet Archive copy of that URL, snapshot dated 2024-05-23: https://web.archive.org/web/20240523122853/https://www.capsugel.com/cpsl-web/kc/library/Capsugel_Vcaps_Sizing_Information_1.pdf
   - Accessed 2026-12-06.
2. **"Capsule Bottles" factsheet**, Capsugel. The PDF document ID is "c3a-38192-v4".
   - Section "2. determine Your Size", row "Capacity: Capsule volume ml": 000 = 1.37, 00 = 0.91, 0EL = 0.78, 0 = 0.68, 1 = 0.50, 2 = 0.37, 3 = 0.30, 4 = 0.21, 5 = 0.13.
   - Original URL: https://www.capsugel.com/cpsl-web/kc/pdfs/Capsule_bottle_factsheet.pdf. On 2026-12-06 it returned HTTP 404.
   - Read from the Internet Archive copy, snapshot dated 2024-02-26: https://web.archive.org/web/20240226041233/https://www.capsugel.com/cpsl-web/kc/pdfs/Capsule_bottle_factsheet.pdf
   - Accessed 2026-12-06.

Corroboration only, not a manufacturer chart: "Capsules | Pharmlabs", UNC Eshelman School of Pharmacy. Its table gives 00 = 0.95 ml and 0 = 0.68 ml and says it is a guide based on capsule box tables. https://pharmlabs.unc.edu/labexercises/compounding/capsules/, accessed 2026-12-06.

## Charts I could not use

- **Capsugel "Coni-Snap® Gelatin Capsule Sizes"** (https://www.capsugel.com/cpsl-web/kc/Coni-Snap®-Gelatin-Capsule-Sizes.pdf): HTTP 404, and no Internet Archive copy exists.
- **Lonza "Capsugel® capsules" Nutra brochure (EMEA, 2024)**: opened, but it has no volume table. It says only "Available in sizes 000 – size 5".
- **ACG**: acg-world.com failed TLS certificate verification. I opened archived copies of the ACGcaps™ GL datasheet and the Encapsulation Catalogue. Neither lists capsule volumes.
- **Qualicaps**: no published volume chart found. The brochure link found by search returned an HTML page, not the PDF.

## Owner decision (2026-12-06)
- Size 0: 0.68 ml.
- Size 00: **0.91 ml**. This is the smaller of the two Capsugel values, so the blend never overfills a capsule. The volume only affects capsule fit and filler; it never affects the caffeine dose.
