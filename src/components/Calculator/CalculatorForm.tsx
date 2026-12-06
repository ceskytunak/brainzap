import { useState, type FormEvent } from 'react';
import { SCREENING_FLAGS, type Dataset, type ScreeningFlag } from '../../data/schema';
import type { Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import type { CalculatorInput, CapsuleSizeId, Mode, Tolerance } from '../../lib/calculator';

interface Props {
  dataset: Dataset;
  locale: Locale;
  onSubmit: (input: CalculatorInput) => void;
}

const MODES: Mode[] = ['light', 'balanced', 'max'];
const TOLERANCES: Tolerance[] = ['normal', 'low'];

export default function CalculatorForm({ dataset, locale, onSubmit }: Props) {
  const [screening, setScreening] = useState<ScreeningFlag[]>([]);
  const [weightKg, setWeightKg] = useState('');
  const [mode, setMode] = useState<Mode>('balanced');
  const [tolerance, setTolerance] = useState<Tolerance>('normal');
  const [baseId, setBaseId] = useState(dataset.bases[0]?.id ?? '');
  const [moduleIds, setModuleIds] = useState<string[]>([]);
  const [capsuleSize, setCapsuleSize] = useState<CapsuleSizeId>('00');
  const [batchServings, setBatchServings] = useState('60');

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit({
      weightKg: Number.parseFloat(weightKg.replace(',', '.')),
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
    <form onSubmit={handleSubmit} className="calc-form">
      <fieldset>
        <legend>{t(locale, 'calc.screening.legend')}</legend>
        {SCREENING_FLAGS.map((flag) => (
          <label key={flag}>
            <input type="checkbox" checked={screening.includes(flag)} onChange={() => setScreening(toggle(screening, flag))} />
            {t(locale, `calc.screening.${flag}`)}
          </label>
        ))}
      </fieldset>

      <label>
        {t(locale, 'calc.weight')}
        <input type="text" inputMode="decimal" required value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
      </label>

      <fieldset>
        <legend>{t(locale, 'calc.mode.legend')}</legend>
        {MODES.map((m) => (
          <label key={m}>
            <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
            {t(locale, `calc.mode.${m}`)}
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
              <input type="checkbox" checked={moduleIds.includes(m.id)} onChange={() => setModuleIds(toggle(moduleIds, m.id))} />
              {m.name[locale]}
            </label>
          ))}
        </fieldset>
      )}

      <label>
        {t(locale, 'calc.capsule')}
        <select value={capsuleSize} onChange={(e) => setCapsuleSize(e.target.value as CapsuleSizeId)}>
          {dataset.capsules.map((c) => (
            <option key={c.id} value={c.id}>{c.id}</option>
          ))}
        </select>
      </label>

      <label>
        {t(locale, 'calc.batch')}
        <input type="number" min={10} max={200} step={1} required value={batchServings} onChange={(e) => setBatchServings(e.target.value)} />
      </label>

      <button type="submit">{t(locale, 'calc.submit')}</button>
    </form>
  );
}
