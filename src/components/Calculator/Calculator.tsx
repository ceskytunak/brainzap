import { useEffect, useId, useRef, useState } from 'react';
import type { Dataset } from '../../data/schema';
import type { Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import { calculate, type CalculatorInput, type CalculatorOutcome } from '../../lib/calculator';
import CalculatorForm from './CalculatorForm';
import CalculatorOutcomeView from './CalculatorOutcomeView';

interface Props {
  /** Validated at build time by src/data/load.ts and serialized into the page. */
  dataset: Dataset;
  locale: Locale;
}

interface Computed {
  input: CalculatorInput;
  outcome: CalculatorOutcome;
}

export default function Calculator({ dataset, locale }: Props) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [computed, setComputed] = useState<Computed | null>(null);
  const [submitCount, setSubmitCount] = useState(0);
  const idPrefix = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<HTMLDivElement>(null);

  // After the disclaimer, move focus into the form so keyboard users do not lose their place.
  useEffect(() => {
    if (acknowledged) rootRef.current?.querySelector<HTMLElement>('legend')?.focus();
  }, [acknowledged]);

  // After each submit, move focus to the outcome heading.
  useEffect(() => {
    if (submitCount > 0) liveRef.current?.querySelector<HTMLElement>('h2')?.focus();
  }, [submitCount]);

  if (!acknowledged) {
    return (
      <section className="calc-ack">
        <p>{t(locale, 'calc.ack.text')}</p>
        <button type="button" onClick={() => setAcknowledged(true)}>{t(locale, 'calc.ack.confirm')}</button>
      </section>
    );
  }

  const invalidFields = computed?.outcome.kind === 'invalid' ? computed.outcome.errors.map((e) => e.field) : [];

  return (
    <div className="calc" ref={rootRef}>
      <CalculatorForm
        dataset={dataset}
        locale={locale}
        invalidFields={invalidFields}
        idPrefix={idPrefix}
        onEdit={() => setComputed(null)}
        onSubmit={(input) => {
          setComputed({ input, outcome: calculate(input, dataset) });
          setSubmitCount((n) => n + 1);
        }}
      />
      <div ref={liveRef}>
        {computed && (
          <CalculatorOutcomeView
            key={submitCount}
            outcome={computed.outcome}
            input={computed.input}
            idPrefix={idPrefix}
            dataset={dataset}
            locale={locale}
          />
        )}
      </div>
    </div>
  );
}
