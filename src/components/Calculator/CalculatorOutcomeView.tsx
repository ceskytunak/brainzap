import type { Dataset } from '../../data/schema';
import { LOCALE_TAGS, type Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import {
  BATCH_SERVINGS,
  WEIGHT_KG,
  type CalculatorInput,
  type CalculatorOutcome,
} from '../../lib/calculator';
import { MAX_CAPSULES_PER_SERVING } from '../../lib/calculator/constants';

interface Props {
  outcome: CalculatorOutcome;
  dataset: Dataset;
  locale: Locale;
  /** What the outcome was computed for; lets the result state its inputs. */
  input?: CalculatorInput;
}


export default function CalculatorOutcomeView({ outcome, dataset, locale, input }: Props) {
  const mg = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: 1 });
  const grams = new Intl.NumberFormat(LOCALE_TAGS[locale], { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const nameOf = (id: string) => dataset.ingredients.find((i) => i.id === id)?.name[locale] ?? id;

  switch (outcome.kind) {
    case 'blocked':
      return (
        <section role="alert" className="calc-blocked">
          <h2 tabIndex={-1}>{t(locale, 'calc.blocked.title')}</h2>
          <p>{t(locale, outcome.flags.length > 0 ? 'calc.blocked.text' : 'calc.blocked.generic')}</p>
          {outcome.flags.length > 0 && (
            <ul>{outcome.flags.map((flag) => <li key={flag}>{t(locale, `calc.screening.${flag}`)}</li>)}</ul>
          )}
        </section>
      );
    case 'invalid':
      return (
        <section role="alert" className="calc-invalid">
          <h2 tabIndex={-1}>{t(locale, 'calc.invalid.title')}</h2>
          <ul>
            {outcome.errors.map((e) => (
              <li key={`${e.field}-${e.code}`} id={`calc-error-${e.field}`}>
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
        <section role="alert" className="calc-unfeasible">
          <h2 tabIndex={-1}>{t(locale, 'calc.unfeasible.title')}</h2>
          <p>
            {outcome.reason === 'too_many_capsules'
              ? t(locale, 'calc.unfeasible.too_many_capsules', { max: MAX_CAPSULES_PER_SERVING })
              : t(locale, 'calc.unfeasible.daily_limit_below_one')}
            {outcome.reason === 'too_many_capsules' && input?.capsuleSize === '0' && ` ${t(locale, 'calc.unfeasible.capsule_hint')}`}
          </p>
        </section>
      );
    case 'ok': {
      const r = outcome.result;
      return (
        <section className="calc-result">
          <h2 tabIndex={-1}>{t(locale, 'calc.result.title')}</h2>
          {input && (
            <p>
              {t(locale, 'calc.result.for', {
                weight: mg.format(input.weightKg),
                mode: t(locale, `calc.mode.name.${input.mode}`),
              })}
            </p>
          )}
          {r.warnings.map((w) => (
            <p key={w} role={w === 'max_mode' ? 'alert' : 'note'} className={`calc-warning calc-warning--${w}`}>{t(locale, `calc.warning.${w}`)}</p>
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
