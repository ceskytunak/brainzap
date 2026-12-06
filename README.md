# BrainZap!

Otevřený recept na domácí kofeinové kapsle a míchačka, která podle hmotnosti spočítá složení
směsi. Nikdy přitom nepřekročí limity EFSA: 200 mg kofeinu na dávku, 3 mg na kilogram hmotnosti a 400 mg za den.
Základní směs obsahuje i ženšen pravý v pevné dávce; jeho denní maximum 2000 mg sušeného kořene
(vyhláška č. 58/2018 Sb.) kalkulačka hlídá stejně. U čistého kofeinu a ženšenu lze zadat údaj z obalu
(obsah kofeinu v %, poměr extraktu) a všechny limity platí i pro tyto hodnoty.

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
| `src/data/*.yaml` | Všechna čísla (ingredience, základy, moduly, kapsle), validovaná zod schématem v `src/data/schema.ts` |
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
