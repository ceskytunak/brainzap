# BrainZap!

Otevřený recept na domácí kofeinové kapsle a míchačka, která spočítá složení kapsle a navážku pro
celou šarži.

- **Jedna dávka je jedna kapsle 00**, ručně plněná a upěchovaná, asi 600 mg prášku. Bere se
  nejvýše 3× denně.
- **Recept je pevný**: matcha, ženšen pravý, guarana, kofein bezvodý, nikotinamid a vitamin B6.
- **Síla směsi určuje podíl řepy** v kapsli: Max bez řepy, Balanced 20 %, Light 50 %. Kofein na
  kapsli je tak asi 97–114 mg (Max), 78–91 mg (Balanced) nebo 49–57 mg (Light).
- **Hmotnost a snášenlivost jen kontrolují limity** EFSA: 200 mg kofeinu na dávku, 3 mg na kilogram
  hmotnosti (při citlivé snášenlivosti 2,1 mg/kg) a 400 mg za den. Když by zvolená síla limit
  překročila nebo se směs nevešla do kapsle, míchačka plynule sníží podíl účinné směsi, doplní
  řepu a uvede to ve výsledku i na štítku.
- Denní maxima ženšenu (2000 mg sušeného kořene, vyhláška č. 58/2018 Sb.), nikotinamidu a
  vitaminu B6 hlídá kalkulačka stejně. U kofeinových surovin a ženšenu lze zadat údaj z obalu
  (obsah kofeinu v %, poměr extraktu); údaj z obalu mění jen hmotnost prášku, nikdy nezvýší dávku.
- Volitelné moduly se v současné verzi nenabízejí.

Web: https://brainzap.cybrainia.cz (plánovaná adresa, zatím nenasazeno)

> Orientační informace, nejde o lékařskou radu. Přečtěte si [Bezpečnost](src/content/pages/bezpecnost.md).

## Vývoj

Vyžaduje Node podle `.nvmrc`.

```bash
npm ci
npm run dev        # http://localhost:4321
npm run verify     # astro check + testy + build
npm run test:e2e   # nejdřív spustí build, pak smoke a CSP testy (Playwright) proti produkčnímu buildu
npm run csp:hashes # vypíše CSP hashe inline skriptů a stylů z dist/ (po buildu)
```

## Jak je to poskládané

| Cesta | Co obsahuje |
|---|---|
| `src/data/*.yaml` | Všechna čísla (ingredience, základ s recepturou, kapsle, upozornění; moduly jsou prázdné), validovaná zod schématem v `src/data/schema.ts` |
| `src/lib/calculator/` | Výpočet směsi: čistá funkce bez UI, s unit a property testy |
| `src/components/Calculator/` | React ostrov míchačky, jediný JavaScript na webu |
| `src/content/` | Texty stránek v Markdownu. Stránky ingrediencí a modulů berou čísla z `src/data`, stránka Bezpečnost uvádí limity EFSA jako text |
| `docs/superpowers/` | Specifikace a implementační plány |
| `legacy/` | Původní neověřený obsah z roku 2023, smaže se po migraci |

Adresa webu pro kanonické odkazy se nastavuje proměnnou `BRAINZAP_SITE_URL` (výchozí je plánovaná adresa výše).

Každá položka v `src/data` má `status`. `draft` se smí objevit při vývoji a v preview, ale produkční
build (`BRAINZAP_REQUIRE_APPROVED=1`) s ní neprojde. `approved` vyžaduje alespoň jeden zdroj.

## Licence

Obsah a data v `src/content/`, `src/data/` a `docs/research/` jsou pod CC BY-SA 4.0
(`LICENSE-CONTENT.md`). Všechno ostatní, včetně `legacy/` a `docs/superpowers/`, je pod MIT (`LICENSE`).
