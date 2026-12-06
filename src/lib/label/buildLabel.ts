import type { Dataset, LabelWarning } from '../../data/schema';
import { DEFAULT_LOCALE, LOCALE_TAGS, type Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import type { CalculatorInput, CalculatorResult, IngredientOverride } from '../calculator/types';

/** One ingredient of a serving. The numbers are the result's, unrounded; `text` is the printed line. */
export interface LabelRow {
  ingredientId: string;
  /** The ingredient's name as in the dataset. */
  name: string;
  /** Mass in one serving: the result's `perServing` mg. */
  mg: number;
  /** Recipe ingredients with an extract ratio only: the dose in dried-material equivalents. */
  rootEquivalentMg?: number;
  /** Recipe ingredients with an extract ratio only: n of an n:1 extract; 1 is the plain dried material. */
  extractRatio?: number;
  text: string;
}

/**
 * Everything printed on the blend label (spec 13.2): final, formatted strings plus the raw
 * numbers they were formatted from, so a test can compare those with the calculator result.
 */
export interface LabelModel {
  header: string;
  caffeineStatement: {
    /** The `caffeine` warnings: the verbatim 1169/2011 Annex III 4.2 statement. */
    text: string;
    /** „(kofein nejvýše … mg v 1 dávce = … kapsle)“ */
    servingText: string;
    /** The result's per-serving caffeine maximum. */
    caffeineMgPerServing: number;
    capsulesPerServing: number;
  };
  composition: {
    /** In descending order of the per-serving mass (1169/2011 Art. 9(1)(b)). */
    ingredientIds: string[];
    /** „Složení: …, tobolka“ */
    text: string;
  };
  perServing: {
    /** Same order as the composition. */
    rows: LabelRow[];
    /** The result's per-serving caffeine maximum. */
    caffeineMg: number;
    caffeineText: string;
  };
  dosage: {
    servingsPerDay: number;
    capsulesPerServing: number;
    capsulesPerDay: number;
    text: string;
  };
  /** „Upraveno: …“ when the active fraction was reduced (spec 14.3); null otherwise. */
  reduction: { activeFraction: number; requestedFraction: number; text: string } | null;
  /** The label values the result used, with the accuracy sentence (spec 12.2); null without any. */
  labelValues: { values: IngredientOverride[]; text: string } | null;
  /** Every warning except the caffeine statement, in `order`. */
  warnings: { id: string; text: string }[];
  /** Lines the user fills in by hand. */
  writeIns: string[];
}

/** Whether a warning belongs on the label of this blend. `caffeine` warnings are the caffeine statement. */
function appliesTo(warning: LabelWarning, ingredientIds: Set<string>, moduleIds: Set<string>): boolean {
  const scope = warning.scope;
  if (typeof scope === 'string') return true;
  if ('ingredient' in scope) return ingredientIds.has(scope.ingredient);
  return moduleIds.has(scope.module);
}

/**
 * „Upraveno: X % účinné směsi místo Y % (důvod: …).“ for a reduced result (spec 14.3), or null when
 * nothing was reduced. X and Y are percentages with one decimal. Shared by the result and the label.
 *
 * X is floored, never rounded up, so a fraction just below the mode never reads as the mode itself
 * („80,0 % místo 80,0 %“, review M1). If the floor still reaches Y, X reads „těsně pod Y“.
 */
export function reductionText(result: CalculatorResult, locale: Locale = DEFAULT_LOCALE): string | null {
  if (result.reductionReasons.length === 0) return null;
  const percent = new Intl.NumberFormat(LOCALE_TAGS[locale], { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const actualTenths = Math.floor(result.activeFraction * 1000);
  const requestedTenths = Math.round(result.requestedFraction * 1000);
  const requested = percent.format(requestedTenths / 10);
  return t(locale, 'calc.warning.fraction_reduced', {
    actual:
      actualTenths < requestedTenths
        ? percent.format(actualTenths / 10)
        : t(locale, 'calc.reduction.justBelow', { percent: requested }),
    requested,
    reasons: result.reductionReasons
      .map((reason) => t(locale, `calc.reduction.reason.${reason}`))
      .join(t(locale, 'calc.reduction.reasonSeparator')),
  });
}

/**
 * Turns an `ok` calculator result into the label model. Pure: no React, no DOM, no clock.
 * `input` must be the input the result was computed from.
 */
export function buildLabel(
  input: CalculatorInput,
  result: CalculatorResult,
  data: Dataset,
  locale: Locale = DEFAULT_LOCALE,
): LabelModel {
  const tag = LOCALE_TAGS[locale];
  const mg = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 });
  const ratio = new Intl.NumberFormat(tag, { maximumFractionDigits: 2 });
  const plural = new Intl.PluralRules(tag);
  const capsuleUnit = (n: number) => {
    const category = plural.select(n);
    return t(locale, category === 'one' || category === 'few' ? `label.unit.capsule.${category}` : 'label.unit.capsule.other');
  };

  const nameOf = (id: string) => data.ingredients.find((i) => i.id === id)?.name[locale] ?? id;
  /** Names run on inside a line, so they start in lower case: „…, kofein bezvodý, …“. */
  const inline = (name: string) => name.charAt(0).toLocaleLowerCase(tag) + name.slice(1);

  // An ingredient with no mass (a filler the actives left no room for) is not in the blend.
  // The sort is stable, so equal masses keep the result's order.
  const rows: LabelRow[] = result.perServing
    .filter((a) => a.mg > 0)
    .sort((a, b) => b.mg - a.mg)
    .map(({ ingredientId, mg: amount }) => {
      const name = nameOf(ingredientId);
      const fixed = result.recipeActives.find((f) => f.ingredientId === ingredientId);
      if (fixed === undefined) {
        return { ingredientId, name, mg: amount, text: t(locale, 'label.perServing.row', { name: inline(name), mg: mg.format(amount) }) };
      }
      const text =
        fixed.extractRatio === 1
          ? t(locale, 'label.perServing.row', { name: inline(name), mg: mg.format(amount) })
          : t(locale, 'label.perServing.extract', {
              name: inline(name),
              ratio: ratio.format(fixed.extractRatio),
              mg: mg.format(amount),
              rootMg: mg.format(fixed.rootEquivalentMg),
            });
      return { ingredientId, name, mg: amount, rootEquivalentMg: fixed.rootEquivalentMg, extractRatio: fixed.extractRatio, text };
    });

  const caffeineMg = result.caffeinePerServingMg.max;
  const capsulesPerServing = result.capsulesPerServing;
  const servingsPerDay = result.maxServingsPerDay;
  const capsulesPerDay = servingsPerDay * capsulesPerServing;

  const ingredientIds = new Set(rows.map((r) => r.ingredientId));
  const moduleIds = new Set(input.moduleIds);
  const ordered = data.warnings
    .filter((w) => appliesTo(w, ingredientIds, moduleIds))
    .sort((a, b) => a.order - b.order);

  const labelValues = result.labelValues.map((v) => ({ ...v }));
  const reduced = reductionText(result, locale);

  return {
    header: t(locale, 'label.header'),
    caffeineStatement: {
      text: ordered.filter((w) => w.scope === 'caffeine').map((w) => w.text[locale]).join(' '),
      servingText: t(locale, 'label.caffeine.serving', {
        mg: mg.format(caffeineMg),
        capsules: capsulesPerServing,
        capsuleUnit: capsuleUnit(capsulesPerServing),
      }),
      caffeineMgPerServing: caffeineMg,
      capsulesPerServing,
    },
    composition: {
      ingredientIds: rows.map((r) => r.ingredientId),
      text: t(locale, 'label.composition', {
        list: [...rows.map((r) => inline(r.name)), t(locale, 'label.composition.capsuleShell')].join(', '),
      }),
    },
    perServing: {
      rows,
      caffeineMg,
      caffeineText: t(locale, 'label.perServing.caffeine', { mg: mg.format(caffeineMg) }),
    },
    dosage: {
      servingsPerDay,
      capsulesPerServing,
      capsulesPerDay,
      text: t(locale, 'label.dosage', {
        capsules: capsulesPerServing,
        capsuleUnit: capsuleUnit(capsulesPerServing),
        servings: servingsPerDay,
      }),
    },
    reduction:
      reduced === null
        ? null
        : { activeFraction: result.activeFraction, requestedFraction: result.requestedFraction, text: reduced },
    labelValues:
      labelValues.length === 0
        ? null
        : {
            values: labelValues,
            text: t(locale, 'calc.result.labelValues', {
              list: labelValues
                .map((v) =>
                  v.caffeinePercent !== undefined
                    ? t(locale, 'calc.result.labelValue.caffeine', { name: nameOf(v.ingredientId), percent: ratio.format(v.caffeinePercent) })
                    : t(locale, 'calc.result.labelValue.ratio', { name: nameOf(v.ingredientId), ratio: ratio.format(v.extractRatio ?? 1) }),
                )
                .join(', '),
            }),
          },
    warnings: ordered.filter((w) => w.scope !== 'caffeine').map((w) => ({ id: w.id, text: w.text[locale] })),
    writeIns: [t(locale, 'label.writeIn.madeOn'), t(locale, 'label.writeIn.useBy')],
  };
}
