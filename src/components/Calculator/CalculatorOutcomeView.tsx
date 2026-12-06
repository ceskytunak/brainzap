import type { Dataset } from '../../data/schema';
import type { Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import type { CalculatorOutcome } from '../../lib/calculator';

interface Props {
  outcome: CalculatorOutcome;
  dataset: Dataset;
  locale: Locale;
}

const mg = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 });
const grams = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CalculatorOutcomeView({ outcome, dataset, locale }: Props) {
  const nameOf = (id: string) => dataset.ingredients.find((i) => i.id === id)?.name[locale] ?? id;

  switch (outcome.kind) {
    case 'blocked':
      return (
        <section role="alert" className="calc-blocked">
          <h2>{t(locale, 'calc.blocked.title')}</h2>
          <p>{t(locale, 'calc.blocked.text')}</p>
          {outcome.flags.length > 0 && (
            <ul>{outcome.flags.map((flag) => <li key={flag}>{t(locale, `calc.screening.${flag}`)}</li>)}</ul>
          )}
        </section>
      );
    case 'invalid':
      return (
        <section role="alert" className="calc-invalid">
          <h2>{t(locale, 'calc.invalid.title')}</h2>
          <ul>
            {outcome.errors.map((e) => (
              <li key={`${e.field}-${e.code}`}>
                {e.field === 'weightKg' || e.field === 'batchServings'
                  ? t(locale, `calc.invalid.${e.field}`)
                  : t(locale, 'calc.invalid.other')}
              </li>
            ))}
          </ul>
        </section>
      );
    case 'unfeasible':
      return <p role="alert" className="calc-unfeasible">{t(locale, `calc.unfeasible.${outcome.reason}`)}</p>;
    case 'ok': {
      const r = outcome.result;
      return (
        <section className="calc-result" aria-live="polite">
          <h2>{t(locale, 'calc.result.title')}</h2>
          {r.warnings.map((w) => (
            <p key={w} role="note" className={`calc-warning calc-warning--${w}`}>{t(locale, `calc.warning.${w}`)}</p>
          ))}
          <dl>
            <dt>{t(locale, 'calc.result.caffeine')}</dt>
            <dd>{mg.format(r.caffeinePerServingMg.min)}–{mg.format(r.caffeinePerServingMg.max)} mg</dd>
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
          <h3>{t(locale, 'calc.result.batch')} ({r.batchCapsules} ×)</h3>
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
