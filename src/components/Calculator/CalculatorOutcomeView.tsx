import type { Dataset } from '../../data/schema';
import { LOCALE_TAGS, type Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import {
  BATCH_SERVINGS,
  MAX_CAPSULES_PER_SERVING,
  WEIGHT_KG,
  type CalculatorInput,
  type CalculatorOutcome,
} from '../../lib/calculator';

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

  const nameOf = (id: string) => dataset.ingredients.find((i) => i.id === id)?.name[locale] ?? id;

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
              <li key={`${e.field}-${e.code}`} id={`${idPrefix}-error-${e.field}`}>
                {e.field === 'weightKg'
                  ? t(locale, 'calc.invalid.weightKg', WEIGHT_KG)
                  : e.field === 'batchServings'
                    ? t(locale, 'calc.invalid.batchServings', BATCH_SERVINGS)
                    : t(locale, 'calc.invalid.other')}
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
            {outcome.reason === 'too_many_capsules'
              ? t(
                  locale,
                  input.moduleIds.length > 0 ? 'calc.unfeasible.too_many_capsules' : 'calc.unfeasible.too_many_capsules.noModules',
                  { max: MAX_CAPSULES_PER_SERVING },
                )
              : t(locale, 'calc.unfeasible.daily_limit_below_one')}
            {outcome.reason === 'too_many_capsules' && input.capsuleSize === '0' && ` ${t(locale, 'calc.unfeasible.capsule_hint')}`}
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
            <thead><tr><th>{t(locale, 'calc.result.ingredient')}</th><th>{t(locale, 'calc.result.amountG')}</th></tr></thead>
            <tbody>
              {r.batch.map((b) => (
                <tr key={b.ingredientId}><td>{nameOf(b.ingredientId)}</td><td>{grams.format(b.grams)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      );
    }
  }
}
