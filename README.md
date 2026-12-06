# BrainZap!

Otevřený recept na domácí kofeinové kapsle a míchačka, která podle hmotnosti spočítá složení
směsi. Nikdy přitom nepřekročí limity EFSA: 200 mg kofeinu na dávku a 400 mg denně.

Web: https://brainzap.cybrainia.cz

> Orientační informace, nejde o lékařskou radu. Přečtěte si [Bezpečnost](src/content/pages/bezpecnost.md).

## Vývoj

Vyžaduje Node podle `.nvmrc`.

```bash
npm ci
npm run dev        # http://localhost:4321
npm run verify     # astro check + testy + build
npm run test:e2e   # smoke testy (Playwright) proti produkčnímu buildu
```

## Jak je to poskládané

| Cesta | Co obsahuje |
|---|---|
| `src/data/*.yaml` | Všechna čísla (ingredience, základy, moduly, kapsle), validovaná zod schématem v `src/data/schema.ts` |
| `src/lib/calculator/` | Výpočet směsi: čistá funkce bez UI, s unit a property testy |
| `src/components/Calculator/` | React ostrov míchačky, jediný JavaScript na webu |
| `src/content/` | Texty stránek v Markdownu, čísla si berou z `src/data` |
| `docs/superpowers/` | Specifikace a implementační plány |
| `legacy/` | Původní neověřený obsah z roku 2023, smaže se po migraci |

Každá položka v `src/data` má `status`. `draft` se smí objevit při vývoji a v preview, ale produkční
build (`BRAINZAP_REQUIRE_APPROVED=1`) s ní neprojde. `approved` vyžaduje alespoň jeden zdroj.

## Licence

Kód MIT (`LICENSE`), obsah a data CC BY-SA 4.0 (`LICENSE-CONTENT.md`).
