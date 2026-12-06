import { useState, type SyntheticEvent } from 'react';
import { SCREENING_FLAGS } from '../../data/constants';
import type { Dataset, ScreeningFlag } from '../../data/schema';
import { LOCALE_TAGS, type Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import {
  BATCH_SERVINGS,
  MG_PER_KG,
  SINGLE_DOSE_CAP_MG,
  WEIGHT_KG,
  type CalculatorInput,
  type CapsuleSizeId,
  type InputField,
  type Mode,
  type Tolerance,
} from '../../lib/calculator';

interface Props {
  dataset: Dataset;
  locale: Locale;
  onSubmit: (input: CalculatorInput) => void;
  /** Called on any edit, so the caller can drop a result that no longer matches the form. */
  onEdit: () => void;
  /** Fields the last submit rejected; they get aria-invalid and a link to the error text. */
  invalidFields: InputField[];
  /** Same prefix the outcome view uses for its error ids. */
  idPrefix: string;
}

const MODES: Mode[] = ['light', 'balanced', 'max'];
const TOLERANCES: Tolerance[] = ['normal', 'low'];

export default function CalculatorForm({ dataset, locale, onSubmit, onEdit, invalidFields, idPrefix }: Props) {
  const [screening, setScreening] = useState<ScreeningFlag[]>([]);
  const [weightKg, setWeightKg] = useState('');
  const [mode, setMode] = useState<Mode>('balanced');
  const [tolerance, setTolerance] = useState<Tolerance>('normal');
  const [baseId, setBaseId] = useState(dataset.bases[0]?.id ?? '');
  const [moduleIds, setModuleIds] = useState<string[]>([]);
  const [capsuleSize, setCapsuleSize] = useState<CapsuleSizeId>('00');
  const [batchServings, setBatchServings] = useState('60');

  const numbers = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: 2 });
  const modeParams = (m: Mode) => ({ mgPerKg: numbers.format(MG_PER_KG[m]), capMg: numbers.format(SINGLE_DOSE_CAP_MG) });
  const isInvalid = (field: InputField) => invalidFields.includes(field);
  const errorId = (field: InputField) => (isInvalid(field) ? `${idPrefix}-error-${field}` : undefined);

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    // Strict on purpose: digits with an optional one- or two-digit decimal part, nothing else.
    const m = /^\s*(\d{1,3})(?:[.,](\d{1,2}))?\s*$/.exec(weightKg);
    onSubmit({
      weightKg: m ? Number(`${m[1]}.${m[2] ?? '0'}`) : Number.NaN,
      mode,
      tolerance,
      screening,
      baseId,
      moduleIds,
      capsuleSize,
      batchServings: Number(batchServings),
    });
  }

  return (
    <form onSubmit={handleSubmit} onChange={onEdit} noValidate className="calc-form">
      <fieldset>
        <legend tabIndex={-1}>{t(locale, 'calc.screening.legend')}</legend>
        {SCREENING_FLAGS.map((flag) => (
          <label key={flag}>
            <input type="checkbox" checked={screening.includes(flag)} onChange={() => setScreening((s) => toggle(s, flag))} />
            {t(locale, `calc.screening.${flag}`)}
          </label>
        ))}
      </fieldset>

      <label>
        {t(locale, 'calc.weight')}
        <input
          type="text"
          inputMode="decimal"
          required
          value={weightKg}
          aria-invalid={isInvalid('weightKg') || undefined}
          aria-describedby={[`${idPrefix}-weight-hint`, errorId('weightKg')].filter(Boolean).join(' ')}
          onChange={(e) => setWeightKg(e.target.value)}
        />
      </label>
      <p id={`${idPrefix}-weight-hint`}>{t(locale, 'calc.weight.hint', WEIGHT_KG)}</p>

      <fieldset>
        <legend>{t(locale, 'calc.mode.legend')}</legend>
        {MODES.map((m) => (
          <label key={m}>
            <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
            {t(locale, `calc.mode.${m}`, modeParams(m))}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend>{t(locale, 'calc.tolerance.legend')}</legend>
        {TOLERANCES.map((tol) => (
          <label key={tol}>
            <input type="radio" name="tolerance" checked={tolerance === tol} onChange={() => setTolerance(tol)} />
            {t(locale, `calc.tolerance.${tol}`)}
          </label>
        ))}
      </fieldset>

      {dataset.bases.length > 1 && (
        <label>
          {t(locale, 'calc.base')}
          <select value={baseId} onChange={(e) => setBaseId(e.target.value)}>
            {dataset.bases.map((b) => (
              <option key={b.id} value={b.id}>{b.name[locale]}</option>
            ))}
          </select>
        </label>
      )}

      {dataset.modules.length > 0 && (
        <fieldset>
          <legend>{t(locale, 'calc.modules.legend')}</legend>
          {dataset.modules.map((m) => (
            <label key={m.id}>
              <input type="checkbox" checked={moduleIds.includes(m.id)} onChange={() => setModuleIds((ids) => toggle(ids, m.id))} />
              {m.name[locale]}
            </label>
          ))}
        </fieldset>
      )}

      <label>
        {t(locale, 'calc.capsule')}
        <select value={capsuleSize} onChange={(e) => setCapsuleSize(e.target.value as CapsuleSizeId)}>
          {dataset.capsules.map((c) => (
            <option key={c.id} value={c.id}>{t(locale, 'calc.capsule.option', { id: c.id })}</option>
          ))}
        </select>
      </label>

      <label>
        {t(locale, 'calc.batch')}
        <input
          type="number"
          min={BATCH_SERVINGS.min}
          max={BATCH_SERVINGS.max}
          step={1}
          required
          value={batchServings}
          aria-invalid={isInvalid('batchServings') || undefined}
          aria-describedby={errorId('batchServings')}
          onChange={(e) => setBatchServings(e.target.value)}
        />
      </label>

      <button type="submit">{t(locale, 'calc.submit')}</button>
    </form>
  );
}
