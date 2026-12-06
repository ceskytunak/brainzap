import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Dataset } from '../../data/schema';
import type { Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import { calculate, type CalculatorInput, type CalculatorOutcome } from '../../lib/calculator';
import CalculatorForm from './CalculatorForm';
import CalculatorOutcomeView from './CalculatorOutcomeView';
import LabelPreview from './LabelPreview';
import { buildLabel } from '../../lib/label/buildLabel';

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
  /** The form's input as it stands, reported on every change; null until the form has mounted. */
  const [currentInput, setCurrentInput] = useState<CalculatorInput | null>(null);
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

  // The live label (spec 13.1). `calculate` is pure and cheap, so it runs on every change without a
  // debounce: the panel always shows the current input, never a dose from an earlier state.
  const label = useMemo(() => {
    if (!acknowledged || currentInput === null) return null;
    const outcome = calculate(currentInput, dataset);
    return outcome.kind === 'ok' ? buildLabel(currentInput, outcome.result, dataset, locale) : null;
  }, [acknowledged, currentInput, dataset, locale]);

  if (!acknowledged) {
    return (
      <section className="calc-ack">
        <p>{t(locale, 'calc.ack.text')}</p>
        <button type="button" onClick={() => setAcknowledged(true)}>{t(locale, 'calc.ack.confirm')}</button>
      </section>
    );
  }

  const errors = computed?.outcome.kind === 'invalid' ? computed.outcome.errors : [];

  return (
    <div className="calc" ref={rootRef}>
      <CalculatorForm
        dataset={dataset}
        locale={locale}
        errors={errors}
        idPrefix={idPrefix}
        onEdit={() => setComputed(null)}
        onInput={setCurrentInput}
        onSubmit={(input) => {
          setComputed({ input, outcome: calculate(input, dataset) });
          setSubmitCount((n) => n + 1);
        }}
      />
      <LabelPreview label={label} locale={locale} idPrefix={idPrefix} />
      <div ref={liveRef} className="calc-outcome">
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
