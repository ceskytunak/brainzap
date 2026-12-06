import type { Locale } from './config';

const cs = {
  'site.name': 'BrainZap!',
  'site.tagline': 'Otevřený recept na domácí kofeinové kapsle.',
  'nav.calculator': 'Míchačka',
  'nav.ingredients': 'Ingredience',
  'nav.modules': 'Moduly',
  'nav.howto': 'Jak plnit kapsle',
  'nav.safety': 'Bezpečnost',
  'nav.about': 'O projektu',
  'draft.banner': 'Pracovní verze: údaje zatím nejsou ověřené. Nepoužívejte je k přípravě směsi.',
  'draft.label': 'Pracovní verze',
  'a11y.skipLink': 'Přeskočit na obsah',
  'a11y.mainNav': 'Hlavní navigace',
  'sources.title': 'Zdroje',
  'sources.cited': 'citováno',
  'ingredient.caffeineContent': 'Obsah kofeinu',
  'module.contraindications': 'Nevhodné',
  'module.empty': 'Moduly zatím připravujeme.',
  'page.calculator.description': 'Spočítejte si složení kofeinových kapslí podle své hmotnosti.',
  'page.modules.description': 'Volitelné doplňky k základní směsi a jejich pevné dávky.',
  'page.ingredients.description': 'Ingredience, ze kterých se BrainZap! míchá, a zdroje údajů o nich.',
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
  'calc.screening.ulcer_or_hyperthyroidism':
    'Mám vředovou chorobu žaludku nebo dvanáctníku, nebo zvýšenou činnost štítné žlázy',
  'calc.weight': 'Hmotnost (kg)',
  'calc.mode.legend': 'Síla směsi',
  'calc.mode.light':
    'Light: nižší dávka kofeinu (asi {mgPerKg} mg/kg)',
  'calc.mode.balanced':
    'Balanced: střední dávka kofeinu (asi {mgPerKg} mg/kg)',
  'calc.mode.max':
    'Max: nejvyšší dávka, kterou míchačka spočítá ({mgPerKg} mg/kg, nejvýše {capMg} mg). Odpovídá horní hranici, kterou EFSA u zdravých dospělých nepovažuje za rizikovou.',
  'calc.mode.name.light': 'Light',
  'calc.mode.name.balanced': 'Balanced',
  'calc.mode.name.max': 'Max',
  'calc.tolerance.legend': 'Jak snášíte kofein?',
  'calc.tolerance.normal': 'Běžně (piju kávu bez potíží)',
  'calc.tolerance.low': 'Citlivě (po kávě se mi buší srdce nebo špatně spím)',
  'calc.base': 'Základ',
  'calc.modules.legend': 'Volitelné moduly',
  'calc.capsule': 'Velikost kapsle',
  'calc.batch': 'Počet dávek v šarži',
  'calc.weight.hint': 'Mezi {min} a {max} kg, desetinná čárka je v pořádku.',
  'calc.capsule.option': 'Velikost {id}',
  'calc.blocked.generic':
    'Zadání se nepodařilo bezpečně ověřit, proto směs nespočítáme. Obnovte prosím stránku a zkuste to znovu.',
  'calc.unfeasible.too_many_capsules.noModules':
    'Směs se nevejde do {max} kapslí na dávku. Zkuste nižší režim.',
  'calc.warning.lead': 'Upozornění:',
  'calc.unfeasible.title': 'Směs nelze sestavit',
  'calc.unfeasible.capsule_hint': 'Větší kapsle (00) pojme víc.',
  'calc.result.for': 'Spočítáno pro hmotnost {weight} kg, režim {mode}.',
  'calc.result.mgRange': '{min}–{max} mg',
  'calc.result.batchCapsules': 'celkem {n} kapslí',
  'calc.submit': 'Spočítat směs',

  'calc.blocked.title':
    'Směs vám nemůžeme spočítat',
  'calc.blocked.text':
    'V situaci, kterou jste označili, může být kofein i další složky směsi rizikové. Než začnete kofein užívat, poraďte se prosím s lékařem nebo lékárníkem.',
  'calc.invalid.title': 'Zkontrolujte prosím zadání',
  'calc.invalid.weightKg':
    'Hmotnost musí být mezi {min} a {max} kg.',
  'calc.invalid.batchServings':
    'Počet dávek musí být celé číslo mezi {min} a {max}.',
  'calc.invalid.other': 'Některá volba není platná. Obnovte prosím stránku.',
  'calc.unfeasible.too_many_capsules':
    'Směs se nevejde do {max} kapslí na dávku. Odeberte některý modul.',
  'calc.unfeasible.daily_limit_below_one': 'Zvolené moduly překračují bezpečný denní limit. Odeberte některý modul.',

  'calc.result.title': 'Vaše směs',
  'calc.result.caffeine': 'Kofein na dávku',
  'calc.result.capsules': 'Kapslí na dávku',
  'calc.result.maxPerDay': 'Nejvýše dávek denně',
  'calc.result.perCapsule': 'Složení jedné kapsle',
  'calc.result.fillPerCapsule': 'Hmotnost náplně jedné kapsle: {mg} mg',
  'calc.result.batch': 'Navážka pro celou šarži',
  'calc.result.ingredient': 'Ingredience',
  'calc.result.amountMg': 'mg',
  'calc.result.amountG': 'g',
  'calc.result.amount': 'Množství',
  'calc.warning.max_mode':
    'Režim Max obsahuje vysokou dávku kofeinu. Nepřekračujte uvedený počet dávek denně, neužívejte jej večer, nekombinujte s kávou ani energetickými nápoji a při bušení srdce, úzkosti nebo nevolnosti přestaňte.',
  'calc.warning.geometric_dilution':
    'Čistý kofein nejdřív důkladně promíchejte se zhruba stejným množstvím plnidla, pak přidávejte zbytek směsi postupně po menších dávkách a pokaždé promíchejte (postupné ředění). Jinak může část kapslí obsahovat násobek dávky kofeinu.',
  'calc.warning.daily_limit_low': 'Kvůli denním limitům složek užívejte nejvýše jednu dávku denně.',
  'calc.formChoice.legend': '{name}: jakou formu máte?',
  'calc.formChoice.ratio.powder': 'Mletý sušený kořen – na obalu není slovo „extrakt“ ani poměr (např. 4:1)',
  'calc.formChoice.ratio.extract': 'Extrakt – na obalu je poměr, např. 4:1',
  'calc.formChoice.ratio.unknown': 'Extrakt bez uvedeného poměru',
  'calc.formChoice.caffeine.powder': 'Prášek s běžným obsahem kofeinu – na obalu není uveden jiný obsah',
  'calc.formChoice.caffeine.extract': 'Extrakt – na obalu je obsah kofeinu v %',
  'calc.formChoice.caffeine.unknown': 'Extrakt bez uvedeného obsahu',
  'calc.override.legend': 'Údaje z obalu (nepovinné)',
  'calc.override.intro':
    'Pokud máte surovinu s jiným obsahem, než je běžný, opište údaj z obalu. Prázdné pole znamená výchozí hodnotu.',
  'calc.override.caffeine': '{name}: obsah kofeinu v % (výchozí {min}–{max} %, povoleno {allowedMin}–{allowedMax} %)',
  'calc.override.ratio': '{name}: poměr extraktu z obalu, např. 4 pro 4:1 (povoleno {allowedMin}–{allowedMax})',
  'calc.invalid.overrides': 'Některý údaj z obalu je mimo povolený rozsah nebo ho nelze použít.',
  'calc.invalid.form_choice_missing': '{name}: vyberte, jakou formu máte.',
  'calc.invalid.unknown_extract.ratio':
    '{name}: extrakt bez uvedeného poměru nelze bezpečně dávkovat. Pro takový výrobek směs nepočítejte.',
  'calc.invalid.unknown_extract.caffeine':
    '{name}: extrakt bez uvedeného obsahu kofeinu nelze bezpečně dávkovat. Pro takový výrobek směs nepočítejte.',
  'calc.invalid.conflicting_choice': '{name}: zvolte buď prášek, nebo extrakt, ne obojí.',
  'calc.invalid.out_of_range.caffeine': '{name}: obsah kofeinu musí být číslo od {min} do {max} %.',
  'calc.invalid.out_of_range.ratio': '{name}: poměr extraktu musí být číslo od {min} do {max}.',
  'calc.invalid.not_overridable': '{name}: tento údaj z obalu nelze použít. Obnovte prosím stránku.',
  'calc.result.labelValues': 'Použité údaje z obalu: {list}. Výsledek je přesný jen tak, jak přesný je údaj na obalu.',
  'calc.result.labelValue.caffeine': '{name} {percent} % kofeinu',
  'calc.result.labelValue.ratio': '{name} extrakt {ratio}:1',
  'calc.result.fixedActive': '{name}: {mg} mg na dávku, odpovídá {rootMg} mg sušeného kořene.',

  'label.header': 'Domácí kofeinová směs – není určeno k prodeji ani předání',
  'label.caffeine.serving': '(kofein {mg} mg v 1 dávce = {capsules} {capsuleUnit})',
  'label.composition': 'Složení: {list}',
  'label.composition.capsuleShell': 'tobolka',
  'label.perServing.row': '{name} – {mg} mg',
  'label.perServing.extract': '{name}, extrakt {ratio}:1 – {mg} mg, odpovídá {rootMg} mg sušeného kořene',
  'label.perServing.caffeine': 'kofein celkem (ze všech složek) – {mg} mg',
  'label.dosage':
    'Doporučené denní dávkování: {capsules} {capsuleUnit} v 1 dávce, nejvýše {servings}× denně, tj. nejvýše {perDay} {perDayUnit} za den.',
  'label.unit.capsule.one': 'kapsle',
  'label.unit.capsule.few': 'kapsle',
  'label.unit.capsule.other': 'kapslí',
  'label.writeIn.madeOn': 'Vyrobeno dne',
  'label.writeIn.useBy': 'Spotřebujte do',
  'label.writeIn.line': '{label}: ________',
  'label.panel.title': 'Štítek směsi',
  'label.panel.placeholder': 'Vyplňte formulář a štítek se objeví zde.',
  'label.panel.print': 'Vytisknout štítek',
} as const;

export const ui = { cs } satisfies Record<Locale, Record<keyof typeof cs, string>>;

export type UiKey = keyof (typeof ui)['cs'];

/** Looks up a UI string and replaces `{name}` placeholders with `params`. */
export function t(locale: Locale, key: UiKey, params?: Record<string, string | number>): string {
  const text: string = ui[locale][key];
  const filled = params
    ? text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match))
    : text;
  const left = /\{\w+\}/.exec(filled);
  if (left) throw new Error(`Unreplaced placeholder ${left[0]} in UI string "${key}"`);
  return filled;
}
