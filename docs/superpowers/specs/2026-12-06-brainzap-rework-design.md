# BrainZap: přepracování na informační web s míchací kalkulačkou

**Datum:** 2026-12-06
**Stav:** schváleno (návrh), k revizi (spec)
**Nahrazuje:** obsah tohoto repa ve stavu z 2023-11 a repo `ceskytunak/brainzap-app`

Dokument je česky. Kód, identifikátory, názvy souborů, commity a komentáře
zůstávají anglicky. Texty webu jsou česky.

---

## 1. Co stavíme a proč

BrainZap je open source projekt, který ukazuje, jak si doma složit
kofeinovou směs do kapslí z běžně dostupných surovin. Nový web má dvě části:

1. **Informační část**: ověřené popisy ingrediencí a modulů, návod na plnění
   kapslí a stránka o bezpečnosti.
2. **Míchací kalkulačka**: podle hmotnosti uživatele a zvoleného režimu navrhne
   složení kapsle a vážicí seznam pro celou šarži.

Web **nic neprodává** a nesbírá žádná data. Běží na `brainzap.cybrainia.cz`.
Doména je dočasná, proto nesmí být v kódu natvrdo, ale v jednom konfiguračním
místě.

### 1.1 Výchozí stav (analýza z 2026-12-06)

- `ceskytunak/brainzap`: 28 commitů, naposledy 2023-11-10. Obsahuje Markdown
  s 5 recepturami, z nichž čísla má jen *Easy* (Evo, Gotu a Brahmi jsou
  prázdné), dále 10 popisů ingrediencí a tabulku WHO DDD. Texty jsou
  neověřené a místy chybné: matcha uvádí obsah kofeinu o řád vyšší, než
  odpovídá skutečnosti, u gotu koly jsou látky převzaté z brahmi a ginseng
  odkazuje na článek o ostropestřci. README slibuje 3D modely a návod, které
  v repu nejsou.
- `ceskytunak/brainzap-app`: prototyp v Express a Pug se 2 funkčními
  stránkami. `/recipes` a `/accessories` vrací chybu 500, protože chybí
  šablony. Mobilní navigace je rozbitá a `npm audit` hlásí 17 zranitelností,
  z toho 2 kritické. Z prototypu se nepřebírá nic kromě palety barev
  a obrázku na pozadí.
- Původní doména `brainzap.space` se nepřekládá. Web nikdy neběžel.
- GCP projekt `brainzup` z 2023-11-01 je prázdný a má zapnutý billing.

## 2. Rozhodnutí z rozhovoru

| Téma | Rozhodnutí |
|---|---|
| Rozsah | Jen informační web, bez prodejního kanálu |
| Jazyk | CZ a EN, zatím jen CZ. i18n je od začátku připravené, CZ na `/`, EN později na `/en/` |
| Doména | `brainzap.cybrainia.cz`, zatím dočasně |
| Strop kofeinu | Kalkulačka nikdy nedoporučí víc, než EFSA považuje za bezpečné: 200 mg na dávku a 400 mg za den |
| Model směsi | Pevný kofeinový základ a k němu volitelné moduly s pevnou dávkou |
| Vstupy | Hmotnost, režim, bezpečnostní filtr, tolerance kofeinu, velikost kapsle a šarže. Čas užití **není** vstupem |
| Stack | Astro (statický výstup) a React ostrov pro kalkulačku |
| Repo | Tohle repo. `brainzap-app` se po spuštění archivuje |
| Hosting | Samostatný Firebase projekt v existujícím GCP projektu **`brainzup`** (ID se skutečně píše takto) |
| DNS | Zónu `cybrainia.cz` vlastní Terraform v repu `jakubkriz_tech`, takže záznamy přibydou tam |

## 3. Architektura

```
brainzap/
├── src/
│   ├── content/                # Markdown: ingredients/, modules/, pages/ (cs)
│   ├── data/                   # YAML data pro výpočet, validovaná zod schématem
│   ├── lib/calculator/         # čistý TypeScript výpočet, bez UI a bez I/O
│   ├── components/Calculator/  # React ostrov, jediný JS na webu
│   ├── i18n/                   # UI řetězce
│   ├── layouts/
│   └── pages/
├── infra/
│   ├── bootstrap/              # lokální state: API a state bucket
│   └── main/                   # GCS state: Firebase, hosting site, doména, WIF
├── .github/workflows/          # ci.yml, deploy.yml, preview.yml
├── legacy/                     # původní Markdown, smaže se po migraci obsahu
└── docs/superpowers/           # specs a plans
```

**Stránky:** úvod, míchačka, ingredience (výpis a detail), moduly, jak plnit
kapsle, bezpečnost, o projektu.

**Zásady:**

- Výstup je čistě statický (`output: 'static'`). Žádný backend, databáze,
  cookies ani analytika.
- React se načítá jen na stránce míchačky (`client:load` pouze tam).
- Stránky ingrediencí i kalkulačka čtou čísla ze stejného zdroje
  (`src/data`), takže se nemůžou rozejít.
- Konvence (konfigurace Astra, i18n routování, layouty, infra) se přebírají
  z `jakubkriz_tech`, kde jsou ověřené.

## 4. Datový model

Data jsou v `src/data/*.yaml`. Při buildu je validuje zod schéma a build
selže, pokud:

- číslo nemá zdroj,
- podíly kofeinu v základu nedávají součet 1 (s tolerancí 1e-9),
- modul nebo základ odkazuje na neexistující ingredienci,
- `caffeineMgPerG.min > caffeineMgPerG.max`.

```ts
type Source = {
  title: string
  url: string
  publisher: 'EFSA' | 'EU' | 'EMA' | 'PubMed' | 'CZ' | 'other'
  accessed: string // ISO date
}

type Ingredient = {
  id: string                          // 'matcha', 'guarana', 'caffeine_anhydrous', 'beetroot', ...
  role: 'caffeine_source' | 'filler' | 'module_active'
  caffeineMgPerG?: { min: number; max: number }
  bulkDensityGPerMl: number
  sources: Source[]                   // nejméně jeden
}

type Base = {                         // kofeinový základ
  id: string
  caffeineShare: { ingredient: string; share: number }[]  // součet = 1
  sources: Source[]
}

type Module = {                       // volitelný doplněk s pevnou dávkou
  id: string                          // 'b_vitamins', 'ginseng', 'bacopa', ...
  ingredients: { ingredient: string; mgPerServing: number }[]
  limits: { nrvPercent?: number; ulMgPerDay?: number }
  contraindications: ScreeningFlag[]
  sources: Source[]
}

type CapsuleSize = { id: '00'; volumeMl: number; fillMg: number }  // v3 (§14): jen 00, 0,95 ml, 600 mg

type ScreeningFlag =
  | 'pregnancy_or_breastfeeding'
  | 'under_18'
  | 'heart_or_blood_pressure'
  | 'medication'
```

**WHO DDD se už nepoužívá.** Je to metrika pro léčiva. Místo ní platí
referenční hodnoty příjmu podle přílohy XIII nařízení (EU) 1169/2011 (NRV)
a horní limity EFSA (UL). Například u vitaminu B6 je UL podle EFSA (2023)
12 mg/den, zatímco staré DDD uvádělo 160 mg.

Poměry v základu a dávky modulů v tomto dokumentu **nejsou**. Určí je rešerše
obsahu (sekce 6) a před zapsáním do dat je schválí vlastník projektu.

## 5. Výpočet

Výpočet je čistá funkce `calculate(input, data): Result | Blocked`.

```ts
type Input = {
  weightKg: number                    // 40–150
  mode: 'light' | 'balanced' | 'max'
  tolerance: 'low' | 'normal'
  screening: ScreeningFlag[]          // zaškrtnuté příznaky
  baseId: string
  moduleIds: string[]
  capsuleSize: '00'
  batchServings: number               // 10–200
}
```

### 5.1 Kroky

1. **Bezpečnostní filtr.** Když je `screening` neprázdný, výsledek je
   `Blocked` s důvody. Náhradní varianta se nenabízí.
2. **Validace vstupů.** Hodnoty mimo rozsah nebo `NaN` skončí chybou
   validace, výpočet nikdy nepoběží s neplatným vstupem.
3. **Cílový kofein na dávku:**
   `target = min(MG_PER_KG[mode] × weightKg × TOLERANCE[tolerance], 200)`
   - `MG_PER_KG = { light: 1.0, balanced: 1.75, max: 3.0 }`
   - `TOLERANCE = { low: 0.7, normal: 1.0 }`, tedy tolerance dávku nikdy
     nezvyšuje.
4. **Rozpočet do zdrojů:** pro každý zdroj v základu
   `mass_i = target × share_i / caffeineMgPerG_i.max`.
   Počítá se s **horní mezí** obsahu kofeinu, takže skutečný kofein je
   ≤ `target` a strop se nepřekročí ani u suroviny s nejsilnějším obsahem.
5. **Moduly:** připočtou se pevné `mgPerServing`. Kontroluje se, že
   `mgPerServing × maxServingsPerDay ≤ ulMgPerDay`. Když ne, sníží se
   `maxServingsPerDay` (viz krok 7).
6. **Kapsle:**
   - `activeVolume = Σ mass / bulkDensity`
   - `capsulesPerServing = ceil(activeVolume / (capsule.volumeMl × 0.9))`.
     Když vyjde víc než 3, výsledek je chyba s doporučením větší kapsle nebo
     méně modulů.
   - Zbytek objemu `capsulesPerServing × volume × 0.9 − activeVolume` vyplní
     plnidlo (červená řepa), takže všechny kapsle jsou stejně plné.
7. **Denní limit:**
   `maxServingsPerDay = min(floor(400 / actualCaffeineMax), limity UL modulů)`
   a vždy nejméně 1, jinak výpočet skončí chybou.
8. **Výstup:**
   - složení jedné kapsle v mg,
   - kofein na dávku jako rozsah min–max (podle `caffeineMgPerG.min/max`),
   - vážicí seznam šarže v g zaokrouhlený na 0,01 g,
   - `maxServingsPerDay`,
   - varování: u `max` vždy, dále při denním limitu menším než 2 dávky
     a připomínka postupného ředění.

### 5.2 Orientační hodnoty kofeinu

| Hmotnost | light | balanced | max |
|---|---|---|---|
| 55 kg | 55 mg | 96 mg | 165 mg |
| 80 kg | 80 mg | 140 mg | 200 mg (strop) |

## 6. Obsah a bezpečnost

### 6.1 Migrace starého obsahu

- Původní Markdown se přesune do `legacy/` a nic se z něj nepřevezme bez
  ověření.
- Každá ingredience a každý modul projde rešerší ve zdrojích EFSA, EMA HMPC
  (monografie bylin) a recenzní studie na PubMed. Výsledkem je:
  - popis v neutrálním jazyce bez zdravotních tvrzení. Použít se smí jen
    tvrzení schválená v registru EU podle nařízení (ES) 1924/2006, jinak
    formulace typu „studie zkoumaly…“ s citací,
  - čísla výhradně v `src/data` se zdrojem,
  - kontraindikace a interakce.
- Ingredience, kterou se nepodaří ověřit, na web nejde.
- U gotu koly (*Centella asiatica*) a brahmi (*Bacopa monnieri*) se před
  zařazením prověří jejich status ve vyhlášce č. 58/2018 Sb.

### 6.2 Bezpečnost

- Stránka **Bezpečnost** obsahuje limity EFSA, příznaky předávkování
  kofeinem, kdy vyhledat lékaře a kontakt na Toxikologické informační
  středisko (224 919 293).
- Kalkulačka nic nespočítá, dokud uživatel nepotvrdí upozornění
  „orientační nástroj, nejde o lékařskou radu“.
- Varování v režimu `max` nejde skrýt.
- Návod na plnění kapslí popisuje **postupné ředění** čistého kofeinu (nejdřív
  s malým množstvím matchy, pak postupně dál) a doporučuje váhu s přesností
  0,01 g. Bez toho hrozí kapsle s násobnou dávkou.

### 6.3 Ostatní

- **Licence:** kód MIT, obsah CC BY-SA 4.0.
- **Vynecháno (YAGNI):** 3D modely, pillboxy a etikety, které starý README
  sliboval. Nikdy neexistovaly a dají se přidat později.
- **Vizuál:** paleta z `brainzap-app` (`#16d90c`, `#1b1117`, `#f7efed`,
  `#e9b6c2`, `#c497a4`) a obrázek na pozadí převedený do WebP. Detailní
  vzhled se řeší až v implementaci.

## 7. Testování

- **Výpočet (Vitest):**
  - tabulkové testy proti ručně spočtené tabulce, kterou schválí vlastník
    projektu,
  - property-based testy (fast-check), které pro libovolné validní vstupy
    ověřují:
    - kofein na dávku ≤ 200 mg a ≤ 3 mg/kg,
    - `maxServingsPerDay × kofein ≤ 400 mg`,
    - režimy jsou seřazené light ≤ balanced ≤ max,
    - tolerance `low` dávku nikdy nezvýší,
    - neprázdný screening vždy vrátí `Blocked`,
    - objem se vejde do kapslí,
    - žádná hmotnost není záporná,
  - hraniční hodnoty: 40 a 150 kg, neplatné vstupy a přetečení na víc než
    3 kapsle.
- **Data:** zod validace při buildu (sekce 4).
- **UI kalkulačky (Testing Library):** bez potvrzení upozornění se nic
  nespočítá, blokace je vidět a varování u `max` je vždy zobrazené.
- **Web:** `astro check`, build, kontrola odkazů (lychee) a Playwright smoke
  test na produkčním buildu (úvod, výpočet v kalkulačce, bezpečnost).
- **CI (`ci.yml`, na každý PR):** lint, check, testy, build, kontrola odkazů,
  smoke test a gitleaks. Na závislosti běží Dependabot, verze jsou pinnuté
  a lockfile zamčený.

## 8. Infrastruktura a nasazení

Vzor se přebírá z `jakubkriz_tech/infra`.

**`infra/bootstrap`** (lokální state, spouští se jednou ručně):
- zapne API: Firebase, Firebase Hosting, IAM, IAM Credentials, STS a Cloud
  Resource Manager,
- vytvoří bucket `brainzup-tfstate` (EU, versioning, uniform access).

**`infra/main`** (GCS state):
- `google_firebase_project` pro `brainzup`,
- `google_firebase_hosting_site` s ID `brainzap`. Když je ID obsazené, použije
  se `brainzap-web`,
- `google_firebase_hosting_custom_domain` pro `brainzap.cybrainia.cz`,
- WIF pool a provider s `attribute_condition` omezenou na
  `ceskytunak/brainzap`,
- service account `gha-hosting-deploy` bez klíčů, jen s rolemi
  `roles/firebasehosting.admin` a `roles/serviceusage.serviceUsageConsumer`
  (přidávané po jedné, žádné autoritativní IAM politiky).

**Změna v repu `jakubkriz_tech`** (samostatný PR): do `infra/main/dns.tf`
přibydou TXT pro ověření, který Firebase vyžaduje, a záznam `brainzap` CNAME
`<site>.web.app.`. Předtím se podle komentáře v souboru sníží TTL.

**GitHub Actions:**
- `ci.yml` na PR,
- `preview.yml` nasadí na PR dočasný preview kanál Firebase Hosting,
- `deploy.yml` na push do `main`: build, WIF, `firebase deploy`, s environment
  `production` a povinným schválením. Akce jsou pinnuté na SHA.

**`firebase.json`:** `cleanUrls` a bezpečnostní hlavičky převzaté z cybrainia
(CSP bez `'unsafe-inline'`: `'self'` plus sha256 hashe inline skriptů, kterými Astro hydratuje ostrov kalkulačky; HSTS, nosniff, Referrer-Policy, frame-ancestors none).

**Pořadí spuštění:** bootstrap, main, PR s DNS v `jakubkriz_tech`, vydání
certifikátu a pak první deploy. Repo `brainzap-app` se archivuje (bez mazání)
až po spuštění webu.

## 9. Mimo rozsah

- prodej, objednávky a platby,
- uživatelské účty a ukládání výsledků,
- anglická verze (i18n je připravené, překlad přijde později),
- volné míchání ingrediencí bez pevného základu,
- 3D modely a tiskové podklady,
- analytika a sběr zpětné vazby na webu (zpětná vazba jde přes GitHub
  issues).

## 10. Otevřené body pro implementaci

1. Konkrétní poměry kofeinového základu a dávky modulů určí rešerše
   a schválí vlastník projektu (sekce 4 a 6.1).
2. Status gotu koly a brahmi ve vyhlášce č. 58/2018 Sb. Pokud nejsou
   povolené, modul se nevytvoří.
3. Dostupnost ID hosting site `brainzap` ověří Terraform. Náhradní ID je
   `brainzap-web`.

## 11. Změny po implementaci plánu 1 (2026-12-06)

- **CSP (sekce 8):** Astro hydratuje React ostrov dvěma inline skripty. CSP je
  proto povoluje přesnými sha256 hashi, ne přes `'unsafe-inline'`. Hashe
  počítá `npm run csp:hashes` a `npm run csp:check` zastaví CI i nasazení,
  když přestanou sedět (např. po upgradu Astra).
- **Lint v CI (sekce 7):** roli lintu plní `astro check` se striktním
  tsconfigem; ESLint se nepřidává, dokud nebude potřeba.
- **Limity modulů (sekce 4):** UL je u každé ingredience
  (`ingredients[].ulMgPerDay`), pole `nrvPercent` vypadlo.
- **Produkční pojistka:** běží jako Astro integrace při každém buildu,
  nezávisle na tom, co stránky importují. Neplatná hodnota
  `BRAINZAP_REQUIRE_APPROVED` build zastaví.
- **Obrázek na pozadí (sekce 6.3):** zatím není; přesouvá se do plánu 2
  spolu s ostatním obsahem.


## 12. Změny z plánu 2: ženšen v základu a vlastní koncentrace (2026-12-06)

Rozhodnutí vlastníka po rešerši právního statusu (`docs/research/legal-status.md`).

### 12.1 Ženšen je součást základu

- Základ (`Base`) dostává pole `fixedActives: { ingredientId; mgPerServing }[]`.
  Ženšen (`panax_ginseng`, sušený kořen) je v něm s **pevnou dávkou na dávku
  směsi**, stejnou ve všech režimech (light, balanced, max). Kofein dál škáluje
  s hmotností a režimem.
- Konkrétní `mgPerServing` určí rešerše a schválí vlastník.
- Denní strop: `ulMgPerDay` ingredience je 2000 mg sušeného kořene
  (vyhláška č. 58/2018 Sb., příloha 1, řádek 9). Počet dávek za den se omezí
  tak, aby ho ženšen nikdy nepřekročil (stejný mechanismus jako u modulů).
- Ženšen zabírá objem kapsle. Plnidlo vyplňuje jen zbytek.

### 12.2 Vlastní koncentrace podle obalu

Uživatel může u vybraných surovin přepsat výchozí hodnotu údajem z obalu
produktu, který si koupil. Výchozí hodnoty zůstávají běžné, snadno dostupné
formy (čistý kofein, matcha, guaranový prášek ze semen, sušený kořen ženšenu).

- **Zdroje kofeinu** (`caffeine_anhydrous`, `matcha`, `guarana`): obsah kofeinu
  v % z obalu. Hodnota se bere **jako přesná**: nahradí rozpětí ze zdrojů,
  takže min = max = % × 10 mg/g. Povolený rozsah je v datech u každé
  ingredience (`caffeineOverridePercent: { min; max }`, např. kofein 90–100 %,
  guarana 1–50 %, matcha 0,5–6 %).
- **Ženšen:** poměr extraktu n:1 (DER) z obalu, výchozí 1:1 = sušený kořen.
  Dávka i denní strop se počítají v ekvivalentu sušeného kořene: hmotnost
  extraktu na dávku = `mgPerServing / n`. Povolený rozsah je
  v datech (`extractRatioOverride: { min; max }`, např. 1–20).
- Moduly, plnidlo a sypná hustota se přepisovat nedají.
- Výsledek označí, které hodnoty jsou z obalu, a uvede větu: „Výsledek je
  přesný jen tak, jak přesný je údaj na obalu.“
- Všechny bezpečnostní limity (200 mg, 3 mg/kg, 400 mg, UL) platí pro
  efektivní hodnoty včetně přepsaných. Varování o postupném ředění se
  vyhodnocuje z efektivního obsahu (≥ 500 mg/g).
- Property testy generují i přepsané hodnoty v povolených rozsazích.

### 12.3 Dopad na plány

Změny výpočtu, schématu a UI jdou do samostatného plánu
`2026-12-06-brainzap-calculator-v2.md`, který navazuje na plán 1. Rešerše
a schvalování dat (plán 2) pokračují souběžně. Hodnoty pro nová pole
(`fixedActives`, rozsahy přepisu) dodá plán 2.

### 12.4 Nová otázka v bezpečnostním filtru

Monografie EMA ke guaraně uvádí kontraindikace, na které se filtr zatím
neptá. Přibude zaškrtávací políčko (`ulcer_or_hyperthyroidism`): „Mám
vředovou chorobu žaludku nebo dvanáctníku, nebo zvýšenou činnost štítné
žlázy.“ Stejně jako ostatní otázky výsledek zablokuje a je uvedená na stránce
o bezpečnosti.

### 12.5 Povinná volba formy suroviny (2026-12-06)

Prázdné pole „údaj z obalu“ by znamenalo výchozí prášek. Uživatel s extraktem
by tak mohl dostat mnohonásobnou dávku (např. ženšen 7:1: 600 mg extraktu
odpovídá 4200 mg kořene, víc než dvojnásobek denního maxima). Proto:

- Ingredience s `formChoiceRequired: true` (ženšen; guarana, pokud je
  v základu) vyžadují výslovnou volbu formy: „prášek (výchozí obsah)“, nebo
  „extrakt / jiný obsah podle obalu“. Nic není předvybrané a bez volby se
  výsledek nespočítá.
- Volba „extrakt“ vyžaduje údaj z obalu (poměr n:1, nebo % kofeinu).
- Žádný modul nesmí obsahovat ingredienci, která je pevnou složkou
  (`fixedActives`) některého základu. Poměr extraktu by se jinak týkal jen
  části dávky.

Rozhodnutí vlastníka k dávkám (rešerše v `docs/research/`): ženšen 600 mg
sušeného kořene na dávku, povolený poměr extraktu 1–7:1; bacopa 500 mg nati
na dávku jako modul; gotu kola se nezařazuje (EMA odmítla monografii pro
vnitřní užití kvůli hepatotoxicitě).

### 12.6 Upřesnění po závěrečné recenzi (2026-12-06)

- **Extrakt bez poměru se nepočítá.** Volba formy u ženšenu má tři možnosti:
  - „Mletý sušený kořen – na obalu není slovo extrakt ani poměr“,
  - „Extrakt – na obalu je poměr, např. 4:1“ (zadá se n),
  - „Extrakt bez uvedeného poměru“.

  Třetí možnost výsledek nespočítá a vysvětlí, že takový výrobek nelze bezpečně dávkovat.
- **Údaj z obalu nikdy nesníží předpokládaný obsah kofeinu pod výchozí maximum.** Pokud hodnota z obalu leží uvnitř zdrojovaného rozsahu suroviny, počítá se s horní mezí rozsahu (výchozí cesta). Hodnota mimo rozsah znamená nestandardní výrobek a bere se jako přesná. Výchozí rozsah se v popisku zobrazuje nejvýše do 100 %.
- §12.1: pole se v datech jmenuje `ingredient`, ne `ingredientId`. §12.2: povolený poměr extraktu ženšenu je 1–7 (rozhodnutí vlastníka).

## 13. Štítek směsi (2026-12-06)

Vedle formuláře kalkulačky (na mobilu pod ním) je panel se štítkem pro
domácí směs. Uživatel ho může vytisknout.

### 13.1 Chování
- Formulář při každé změně potichu spustí `calculate`. Štítek se ukáže jen pro
  výsledek `ok`. Pro neúplný, neplatný, zablokovaný nebo neproveditelný vstup
  panel zobrazí „Vyplňte formulář a štítek se objeví zde.“ Nikdy neukazuje
  dávku z předchozího stavu.
- Sekce výsledku pod formulářem a tlačítko „Spočítat směs“ se nemění: úprava
  vstupu dál maže zobrazený výsledek a fokus se dál přesouvá na nadpis výsledku.
- Panel nemá aria-live. Neustále hlášené změny by čtečku obrazovky zahltily.
  Pro čtečku je určen výsledek po stisku tlačítka.

### 13.2 Obsah
- Hlavička: „Domácí kofeinová směs – není určeno k prodeji ani předání“.
  Označení „doplněk stravy“ se nepoužívá, protože výrobek se neuvádí na trh.
- Složení jedné dávky: každá složka v mg (filler i aktivní látky), u pevných
  složek s extraktem i ekvivalent sušeného kořene. Kofein na dávku v mg.
  Počet kapslí na dávku a nejvyšší počet dávek denně.
- Údaje z obalu, pokud byly zadány, s větou o přesnosti z §12.2.
- Varování:
  - obecná, vždy úplná sada: těhotenství a kojení, osoby do 18 let,
    srdce a krevní tlak, léky, vřed a štítná žláza;
  - u složek a modulů podle složení, např. ženšen: cukrovka a nejvýše
    3 měsíce užívání.
  - Kde existuje zákonné znění (vyhláška č. 58/2018 Sb., nařízení (EU)
    č. 1169/2011 příl. III, směrnice 2002/46/ES), použije se doslovně.
- Prázdné řádky „Vyrobeno dne: ____“ a „Spotřebujte do: ____“.
- Štítek neobsahuje žádná zdravotní tvrzení.

### 13.3 Data a architektura
- `src/data/warnings.yaml`: každé varování má `id`, `scope`
  (`general` | `ingredient:<id>` | `module:<id>`), text `{ cs }`, `sources`
  a `status`. Neschválené varování zastaví produkční build stejně jako
  ostatní data.
- `src/lib/label/buildLabel.ts`: čistá funkce `(input, result, dataset) →
  LabelModel`. Neobsahuje React ani DOM.
- `LabelPreview.tsx`: vykreslí model. Tlačítko „Vytisknout štítek“ volá
  `window.print()`. Tiskový styl skryje vše kromě štítku ve formátu A6.
  Nepřidává se žádná knihovna ani výjimka v CSP.

### 13.4 Testy
- Jednotkové testy `buildLabel`, mimo jiné že obecná sada varování je vždy
  úplná.
- Property test: štítek existuje jen pro výsledek `ok` a jeho čísla odpovídají
  výsledku.
- Komponentový test živé aktualizace a e2e test tisku.
- Test, že produkční brána odmítne varování ve stavu draft.

## 14. Model v3: pevná receptura na kapsli (2026-12-06)

Rozhodnutí vlastníka (docs/research/owner-recipe.md). Tato sekce nahrazuje výpočet cíle v mg/kg z §5 a §12.1. Validace, údaje z obalu (§12.2, §12.6), volba formy (§12.5) a štítek (§13) zůstávají.

### 14.1 Dávka a kapsle
- Jedna dávka je **jedna kapsle 00**, užívaná **nejvýše 3× denně**.
- Kapsle 00 pojme **600 mg** prášku (`capsule.fillMg`, praxe vlastníka). Kapsle 0 se nenabízí.
- Sypná hustota se pro výpočet nepoužívá. Rešerše hustot zůstává jako podklad.

### 14.2 Receptura
- Základ (`base.recipe`) obsahuje **referenční množství účinných látek** na jednu dávku. Množství se vztahuje k výchozí formě každé suroviny. Hodnoty jsou převzaté od vlastníka; B6 je snížen na 4 mg a B3 je nikotinamid.

  | Složka | mg |
  |---|---|
  | matcha | 220 |
  | ženšen (sušený kořen) | 150 |
  | guarana | 130 |
  | kofein bezvodý | 100 |
  | nikotinamid | 30 |
  | B6 (pyridoxin) | 4 |

- **Plná kapsle (režim max).** Všechny složky se vynásobí koeficientem `s = 600 / součet výchozích hmotností` (= 600 / 634 = 0,946372). Výchozí formy pak přesně zaplní kapsli.
- **Režimy** určují podíl účinné směsi v kapsli. Zbytek kapsle doplní řepa.

  | Režim | Podíl účinné směsi | Řepa |
  |---|---|---|
  | max | 1,0 | 0 |
  | balanced | 0,8 | 20 % |
  | light | 0,5 | 50 % |

- **Údaje z obalu nemění dávku účinné látky, jen hmotnost prášku.**
  - U kofeinových zdrojů zůstává stejné množství kofeinu (při horní mezi obsahu). Hmotnost prášku je `dávka kofeinu / efektivní obsah`.
  - U ženšenu se n:1 extraktem zůstává stejný ekvivalent kořene a hmotnost je kořen / n.
  - Uvolněné místo doplní řepa. Údaj z obalu tak nikdy nezvýší dávku (§12.6).

### 14.3 Hmotnost a snášenlivost: bezpečnostní kontrola
- Kofein v dávce (horní mez) musí být ≤ 200 mg a ≤ 3 mg/kg × faktor snášenlivosti (běžná 1,0, nízká 0,7).
- **Automatické snížení (vlastník, 2026-12-06).** Když zvolený režim překročí limit kofeinu nebo se směs nevejde do kapsle (např. u kofeinu s nižší čistotou podle obalu), kalkulačka nekončí chybou. Plynule sníží podíl účinné směsi na největší hodnotu, která všechno splní:
  `f = min(podíl režimu, fillMg / M₁, limit / C₁)`. Zde M₁ je hmotnost účinné směsi a C₁ horní mez kofeinu při podílu 1 (se zadanými údaji z obalu) a limit = min(200, 3 × faktor snášenlivosti × kg).
  - Zbytek kapsle doplní řepa. Hmotnosti i dávky se mění lineárně s f.
  - Výsledek i štítek uvedou: „Upraveno: X % účinné směsi místo Y % (důvod: limit kofeinu na dávku / objem kapsle). Skutečný podíl se zaokrouhluje dolů na 0,1 %; když by se rovnal požadovanému, text uvede „těsně pod Y %“.“ Výsledek nabídne i nejbližší slabší režim, pokud existuje.
  - Při minimální hmotnosti 40 kg je vždy f > 0, takže výsledek se vždy spočítá.
- Pod 60 kg kalkulačka doporučí light. Jde jen o upozornění, výpočet nezablokuje.
- Počet dávek denně je `min(3, ⌊400 / kofein na dávku⌋, ⌊UL / dávka⌋ pro každou složku s limitem)`.
  - Ženšen: UL 2000 mg kořene.
  - B6: 12 mg (EFSA 2023).
  - Nikotinamid: 900 mg (SCF/EFSA).

### 14.4 Ručně spočítané hodnoty (výchozí formy, zdrojované rozsahy obsahu kofeinu: bezvodý 985–1015, matcha 13,27–51,8, guarana 11–60 mg/g)

| Režim | matcha | ženšen | guarana | kofein bezv. | nikotinamid | B6 | řepa | kofein min–max | min. kg (běžná / nízká) | dávek/den |
|---|---|---|---|---|---|---|---|---|---|---|
| max | 208,202 | 141,956 | 123,028 | 94,637 | 28,391 | 3,785 | 0 | 97,33–114,22 | 38,1 / 54,4 | 3 |
| balanced | 166,562 | 113,565 | 98,423 | 75,710 | 22,713 | 3,028 | 120 | 77,87–91,38 | 30,5 / 43,5 | 3 |
| light | 104,101 | 70,978 | 61,514 | 47,319 | 14,196 | 1,893 | 300 | 48,67–57,11 | 19,0 / 27,2 | 3 |

B12 vyřazen (vlastník, 2026-12-06): 9 µg na kapsli nelze doma navážit. B6 je čistý pyridoxin; 3 × 3,785 mg = 11,36 mg/den ≤ UL 12 mg.

### 14.5 Moduly
- Volitelné moduly (bacopa) se ve v3 nenabízejí. Do plné kapsle 00 se nevejdou. Návrat modulů je samostatné rozhodnutí.
- Owner decision 2026-12-07: bacopa is out of the project permanently (like B12); no modules are offered.
