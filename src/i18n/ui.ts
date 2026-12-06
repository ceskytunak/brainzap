import type { Locale } from './config';

export const ui = {
  cs: {
    'site.name': 'BrainZap!',
    'site.tagline': 'Otevřený recept na domácí kofeinové kapsle.',
    'nav.home': 'Úvod',
    'nav.calculator': 'Míchačka',
    'nav.ingredients': 'Ingredience',
    'nav.modules': 'Moduly',
    'nav.howto': 'Jak plnit kapsle',
    'nav.safety': 'Bezpečnost',
    'nav.about': 'O projektu',
    'draft.banner': 'Pracovní verze: údaje zatím nejsou ověřené. Nepoužívejte je k přípravě směsi.',
    'footer.license': 'Kód MIT, obsah CC BY-SA 4.0.',
    'footer.disclaimer': 'Orientační informace, nejde o lékařskou radu.',

    'calc.ack.text':
      'Míchačka je orientační nástroj. Nejde o lékařskou radu a výsledek nenahrazuje konzultaci s lékařem nebo lékárníkem.',
    'calc.ack.confirm': 'Rozumím a chci pokračovat',
    'calc.screening.legend': 'Týká se vás něco z následujícího?',
    'calc.screening.pregnancy_or_breastfeeding': 'Jsem těhotná nebo kojím',
    'calc.screening.under_18': 'Je mi méně než 18 let',
    'calc.screening.heart_or_blood_pressure': 'Mám onemocnění srdce nebo vysoký krevní tlak',
    'calc.screening.medication': 'Užívám léky (např. antidepresiva, léky na ředění krve)',
    'calc.weight': 'Hmotnost (kg)',
    'calc.mode.legend': 'Síla směsi',
    'calc.mode.light': 'Light: slabší, víc plnidla',
    'calc.mode.balanced': 'Balanced: v doporučených hodnotách',
    'calc.mode.max': 'Max: nejvíc kofeinu, jaké lze bezpečně doporučit',
    'calc.tolerance.legend': 'Jak snášíte kofein?',
    'calc.tolerance.normal': 'Běžně (piju kávu bez potíží)',
    'calc.tolerance.low': 'Citlivě (po kávě se mi buší srdce nebo špatně spím)',
    'calc.base': 'Základ',
    'calc.modules.legend': 'Volitelné moduly',
    'calc.capsule': 'Velikost kapsle',
    'calc.batch': 'Počet dávek v šarži',
    'calc.submit': 'Spočítat směs',

    'calc.blocked.title': 'Směs vám nespočítáme',
    'calc.blocked.text':
      'U zaškrtnutých situací může být kofein i byliny ze směsi rizikové. Poraďte se prosím s lékařem nebo lékárníkem.',
    'calc.invalid.title': 'Zkontrolujte prosím zadání',
    'calc.invalid.weightKg': 'Hmotnost musí být mezi 40 a 150 kg.',
    'calc.invalid.batchServings': 'Počet dávek musí být celé číslo mezi 10 a 200.',
    'calc.invalid.other': 'Některá volba není platná. Obnovte prosím stránku.',
    'calc.unfeasible.too_many_capsules': 'Směs se nevejde do 3 kapslí na dávku. Zvolte kapsli 00 nebo odeberte modul.',
    'calc.unfeasible.daily_limit_below_one': 'Zvolené moduly překračují bezpečný denní limit. Odeberte některý modul.',

    'calc.result.title': 'Vaše směs',
    'calc.result.caffeine': 'Kofein na dávku',
    'calc.result.capsules': 'Kapslí na dávku',
    'calc.result.maxPerDay': 'Nejvýše dávek denně',
    'calc.result.perCapsule': 'Složení jedné kapsle',
    'calc.result.batch': 'Navážka pro celou šarži',
    'calc.result.ingredient': 'Ingredience',
    'calc.result.amountMg': 'mg',
    'calc.result.amountG': 'g',
    'calc.warning.max_mode':
      'Režim Max obsahuje hodně kofeinu. Neužívejte jej večer, nekombinujte s kávou ani energetickými nápoji a při bušení srdce přestaňte.',
    'calc.warning.geometric_dilution':
      'Čistý kofein nejdřív promíchejte se stejným množstvím matchy, pak postupně přidávejte zbytek (postupné ředění). Jinak mohou některé kapsle obsahovat násobnou dávku.',
    'calc.warning.daily_limit_low': 'Kvůli limitům modulů užívejte nejvýše jednu dávku denně.',
  },
} as const satisfies Record<Locale, Record<string, string>>;

export type UiKey = keyof (typeof ui)['cs'];

export function t(locale: Locale, key: UiKey): string {
  return ui[locale][key];
}
