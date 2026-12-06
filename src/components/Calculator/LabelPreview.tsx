import type { Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import type { LabelModel } from '../../lib/label/buildLabel';

interface Props {
  /** The label of the current input; null when the input does not compute to `ok`. */
  label: LabelModel | null;
  locale: Locale;
  /** Scopes the heading id. */
  idPrefix: string;
}

/**
 * The live blend label beside the form (spec 13). Deliberately not a live region: it changes on every
 * keystroke, and the submitted result is what is announced (spec 13.1).
 */
export default function LabelPreview({ label, locale, idPrefix }: Props) {
  const headingId = `${idPrefix}-label-heading`;
  return (
    <div role="region" aria-labelledby={headingId} className="calc-label-panel">
      <h2 id={headingId}>{t(locale, 'label.panel.title')}</h2>
      {label === null ? (
        <p className="calc-label-placeholder">{t(locale, 'label.panel.placeholder')}</p>
      ) : (
        <>
          <article className="calc-label">
            <p className="calc-label-header">{label.header}</p>
            <p className="calc-label-caffeine">
              <strong>{label.caffeineStatement.text}</strong> {label.caffeineStatement.servingText}
            </p>
            <p>{label.composition.text}</p>
            <ul className="calc-label-rows">
              {label.perServing.rows.map((row) => (
                <li key={row.ingredientId}>{row.text}</li>
              ))}
              <li>{label.perServing.caffeineText}</li>
            </ul>
            <p>{label.dosage.text}</p>
            {label.reduction !== null && <p className="calc-label-reduction">{label.reduction.text}</p>}
            {label.labelValues !== null && <p>{label.labelValues.text}</p>}
            <ul className="calc-label-warnings">
              {label.warnings.map((w) => (
                <li key={w.id}>{w.text}</li>
              ))}
            </ul>
            {label.writeIns.map((line) => (
              <p key={line} className="calc-label-writein">{t(locale, 'label.writeIn.line', { label: line })}</p>
            ))}
          </article>
          <button type="button" className="calc-label-print" onClick={() => window.print()}>
            {t(locale, 'label.panel.print')}
          </button>
        </>
      )}
    </div>
  );
}
