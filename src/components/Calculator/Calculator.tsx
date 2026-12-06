import { useState } from 'react';
import type { Dataset } from '../../data/schema';
import type { Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import { calculate, type CalculatorOutcome } from '../../lib/calculator';
import CalculatorForm from './CalculatorForm';
import CalculatorOutcomeView from './CalculatorOutcomeView';

interface Props {
  /** Validated at build time by src/data/load.ts and serialized into the page. */
  dataset: Dataset;
  locale: Locale;
}

export default function Calculator({ dataset, locale }: Props) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [outcome, setOutcome] = useState<CalculatorOutcome | null>(null);

  if (!acknowledged) {
    return (
      <section className="calc-ack">
        <p>{t(locale, 'calc.ack.text')}</p>
        <button type="button" onClick={() => setAcknowledged(true)}>{t(locale, 'calc.ack.confirm')}</button>
      </section>
    );
  }

  return (
    <div className="calc">
      <CalculatorForm dataset={dataset} locale={locale} onSubmit={(input) => setOutcome(calculate(input, dataset))} />
      {outcome && <CalculatorOutcomeView outcome={outcome} dataset={dataset} locale={locale} />}
    </div>
  );
}
