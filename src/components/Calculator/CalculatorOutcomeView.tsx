import type { Dataset } from '../../data/schema';
import { LOCALE_TAGS, type Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import {
  BATCH_SERVINGS,
  WEIGHT_KG,
  type CalculatorInput,
  type CalculatorOutcome,
  type InputError,
} from '../../lib/calculator';
import { errorElementId } from './errorIds';

interface Props {
  outcome: CalculatorOutcome;
  dataset: Dataset;
  locale: Locale;
  /** What the outcome was computed for; lets the result state its inputs. */
  input: CalculatorInput;
  /** Scopes element ids; the form uses the same prefix to link fields to their errors. */
  idPrefix: string;
}


export default function CalculatorOutcomeView({ outcome, dataset, locale, input, idPrefix }: Props) {
  const headingId = `${idPrefix}-heading`;
  const reasonId = `${idPrefix}-blocked-reason`;
  const warningId = `${idPrefix}-max-warning`;
  const mg = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: 1 });
  const weight = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: 2 });
  const wholeMg = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: 0 });
  const grams = new Intl.NumberFormat(LOCALE_TAGS[locale], { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  /** Batch amounts below 1 g are weighed to the mg, so they are shown in whole mg (review F1). */
  const batchAmount = (g: number) =>
    g < 1 ? `${wholeMg.format(g * 1000)} ${t(locale, 'calc.result.amountMg')}` : `${grams.format(g)} ${t(locale, 'calc.result.amountG')}`;

  const nameOf = (id: string) => dataset.ingredients.find((i) => i.id === id)?.name[locale] ?? id;

  /** A message that names the ingredient, so each label-value error is clear on its own. */
  const ingredientMessage = (e: InputError & { ingredientId: string }) => {
    const ingredient = dataset.ingredients.find((i) => i.id === e.ingredientId);
    const name = nameOf(e.ingredientId);
    if (e.code === 'form_choice_missing') return t(locale, 'calc.invalid.form_choice_missing', { name });
    if (e.code === 'conflicting_choice') return t(locale, 'calc.invalid.conflicting_choice', { name });
    if (e.code === 'unknown_extract') {
      const kind = ingredient?.caffeineOverridePercent !== undefined ? 'caffeine' : 'ratio';
      return t(locale, `calc.invalid.unknown_extract.${kind}`, { name });
    }
    if (e.field === 'overrides' && e.code === 'out_of_range') {
      const bounds = ingredient?.caffeineOverridePercent ?? ingredient?.extractRatioOverride;
      if (bounds !== undefined) {
        const key = ingredient?.caffeineOverridePercent !== undefined ? 'calc.invalid.out_of_range.caffeine' : 'calc.invalid.out_of_range.ratio';
        return t(locale, key, { name, min: weight.format(bounds.min), max: weight.format(bounds.max) });
      }
    }
    return t(locale, 'calc.invalid.not_overridable', { name });
  };

  const errorMessage = (e: InputError) => {
    if (e.ingredientId !== undefined) return ingredientMessage({ ...e, ingredientId: e.ingredientId });
    if (e.field === 'weightKg') return t(locale, 'calc.invalid.weightKg', WEIGHT_KG);
    if (e.field === 'batchServings') return t(locale, 'calc.invalid.batchServings', BATCH_SERVINGS);
    if (e.field === 'overrides' || e.field === 'confirmedDefaults' || e.field === 'unknownExtracts') {
      return t(locale, 'calc.invalid.overrides');
    }
    return t(locale, 'calc.invalid.other');
  };

  switch (outcome.kind) {
    case 'blocked':
      return (
        <section aria-labelledby={headingId} className="calc-blocked">
          <h2 id={headingId} tabIndex={-1} aria-describedby={reasonId}>{t(locale, 'calc.blocked.title')}</h2>
          <p id={reasonId}>{t(locale, outcome.flags.length > 0 ? 'calc.blocked.text' : 'calc.blocked.generic')}</p>
          {outcome.flags.length > 0 && (
            <ul>{outcome.flags.map((flag) => <li key={flag}>{t(locale, `calc.screening.${flag}`)}</li>)}</ul>
          )}
        </section>
      );
    case 'invalid':
      return (
        <section aria-labelledby={headingId} className="calc-invalid">
          <h2 id={headingId} tabIndex={-1}>{t(locale, 'calc.invalid.title')}</h2>
          <ul>
            {outcome.errors.map((e) => (
              <li key={`${e.field}-${e.code}-${e.ingredientId ?? ''}`} id={errorElementId(idPrefix, e)}>
                {errorMessage(e)}
              </li>
            ))}
          </ul>
        </section>
      );
    case 'unfeasible':
      return (
        <section aria-labelledby={headingId} className="calc-unfeasible">
          <h2 id={headingId} tabIndex={-1}>{t(locale, 'calc.unfeasible.title')}</h2>
          <p>
            {outcome.reason === 'capsule_overflow'
              ? t(locale, 'calc.unfeasible.capsule_overflow')
              : t(locale, 'calc.unfeasible.daily_limit_below_one')}
          </p>
        </section>
      );
    case 'mode_too_strong':
      return (
        <section aria-labelledby={headingId} className="calc-unfeasible">
          <h2 id={headingId} tabIndex={-1}>{t(locale, 'calc.modeTooStrong.title')}</h2>
          <p>
            {outcome.strongestAllowed === null
              ? t(locale, 'calc.modeTooStrong.none')
              : t(locale, 'calc.modeTooStrong.suggest', { mode: t(locale, `calc.mode.name.${outcome.strongestAllowed}`) })}
          </p>
        </section>
      );
    case 'ok': {
      const r = outcome.result;
      return (
        <section aria-labelledby={headingId} className="calc-result">
          <h2
            id={headingId}
            tabIndex={-1}
            aria-describedby={r.warnings.includes('max_mode') ? warningId : undefined}
          >{t(locale, 'calc.result.title')}</h2>
          <p>
            {t(locale, 'calc.result.for', {
              weight: weight.format(input.weightKg),
              mode: t(locale, `calc.mode.name.${input.mode}`),
            })}
          </p>
          {r.labelValues.length > 0 && (
            <p className="calc-label-values">
              {t(locale, 'calc.result.labelValues', {
                list: r.labelValues
                  .map((v) =>
                    v.caffeinePercent !== undefined
                      ? t(locale, 'calc.result.labelValue.caffeine', { name: nameOf(v.ingredientId), percent: weight.format(v.caffeinePercent) })
                      : t(locale, 'calc.result.labelValue.ratio', { name: nameOf(v.ingredientId), ratio: weight.format(v.extractRatio ?? 1) }),
                  )
                  .join(', '),
              })}
            </p>
          )}
          {r.warnings.map((w) => (
            <p key={w} id={w === 'max_mode' ? warningId : undefined} className={`calc-warning calc-warning--${w}`}>
              <strong>{t(locale, 'calc.warning.lead')}</strong> {t(locale, `calc.warning.${w}`)}
            </p>
          ))}
          <dl>
            <dt>{t(locale, 'calc.result.caffeine')}</dt>
            <dd>{t(locale, 'calc.result.mgRange', { min: mg.format(r.caffeinePerServingMg.min), max: mg.format(r.caffeinePerServingMg.max) })}</dd>
            <dt>{t(locale, 'calc.result.capsules')}</dt>
            <dd>{r.capsulesPerServing}</dd>
            <dt>{t(locale, 'calc.result.maxPerDay')}</dt>
            <dd>{r.maxServingsPerDay}</dd>
          </dl>
          {r.recipeActives.map((f) => (
            <p key={f.ingredientId} className="calc-fixed-active">
              {t(locale, 'calc.result.fixedActive', {
                name: nameOf(f.ingredientId),
                mg: wholeMg.format(f.mg),
                rootMg: wholeMg.format(f.rootEquivalentMg),
              })}
            </p>
          ))}
          <h3>{t(locale, 'calc.result.perCapsule')}</h3>
          <table>
            <thead><tr><th>{t(locale, 'calc.result.ingredient')}</th><th>{t(locale, 'calc.result.amountMg')}</th></tr></thead>
            <tbody>
              {r.perCapsule.map((a) => (
                <tr key={a.ingredientId}><td>{nameOf(a.ingredientId)}</td><td>{mg.format(a.mg)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="calc-fill-weight">
            {t(locale, 'calc.result.fillPerCapsule', { mg: wholeMg.format(r.perCapsule.reduce((sum, a) => sum + a.mg, 0)) })}
          </p>
          <h3>{t(locale, 'calc.result.batch')} ({t(locale, 'calc.result.batchCapsules', { n: r.batchCapsules })})</h3>
          <table>
            <thead><tr><th>{t(locale, 'calc.result.ingredient')}</th><th>{t(locale, 'calc.result.amount')}</th></tr></thead>
            <tbody>
              {r.batch.map((b) => (
                <tr key={b.ingredientId}><td>{nameOf(b.ingredientId)}</td><td>{batchAmount(b.grams)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      );
    }
  }
}
