import { useEffect, useMemo, useState, type SyntheticEvent } from 'react';
import { SCREENING_FLAGS } from '../../data/constants';
import type { Dataset, Ingredient, ScreeningFlag } from '../../data/schema';
import { LOCALE_TAGS, type Locale } from '../../i18n/config';
import { t } from '../../i18n/ui';
import {
  BATCH_SERVINGS,
  MG_PER_KG,
  SINGLE_DOSE_CAP_MG,
  WEIGHT_KG,
  type CalculatorInput,
  type CapsuleSizeId,
  type InputError,
  type InputField,
  type Mode,
  type Tolerance,
} from '../../lib/calculator';
import { errorElementId } from './errorIds';
import { FORM_CHOICES, kindOf, overridableIngredients, toCalculatorInput, type FormChoice } from './formInput';

interface Props {
  dataset: Dataset;
  locale: Locale;
  onSubmit: (input: CalculatorInput) => void;
  /** Called on any edit, so the caller can drop a result that no longer matches the form. */
  onEdit: () => void;
  /**
   * Receives the form's current input after every change (and once on mount), parsed exactly as a
   * submit would parse it. Must be stable across renders, e.g. a state setter.
   */
  onInput?: (input: CalculatorInput) => void;
  /** Errors of the last submit; the offending fields get aria-invalid and a link to the error text. */
  errors: InputError[];
  /** Same prefix the outcome view uses for its error ids. */
  idPrefix: string;
}

const MODES: Mode[] = ['light', 'balanced', 'max'];
const TOLERANCES: Tolerance[] = ['normal', 'low'];

export default function CalculatorForm({ dataset, locale, onSubmit, onEdit, onInput, errors, idPrefix }: Props) {
  const [screening, setScreening] = useState<ScreeningFlag[]>([]);
  const [weightKg, setWeightKg] = useState('');
  const [mode, setMode] = useState<Mode>('balanced');
  const [tolerance, setTolerance] = useState<Tolerance>('normal');
  const [baseId, setBaseId] = useState(dataset.bases[0]?.id ?? '');
  const [moduleIds, setModuleIds] = useState<string[]>([]);
  const [capsuleSize, setCapsuleSize] = useState<CapsuleSizeId>('00');
  const [batchServings, setBatchServings] = useState('60');
  /** Label values keyed by ingredient id, as typed. Keyed to the base's ingredients, so a base change clears them. */
  const [labelValues, setLabelValues] = useState<Record<string, string>>({});
  /** The explicit form choice of each `formChoiceRequired` ingredient (spec 12.5); nothing is preselected. */
  const [formChoices, setFormChoices] = useState<Record<string, FormChoice>>({});
  const [overridesOpen, setOverridesOpen] = useState(false);

  const overridable = overridableIngredients(dataset, baseId);
  const required = overridable.filter((i) => i.formChoiceRequired === true);
  const optional = overridable.filter((i) => i.formChoiceRequired !== true);

  const numbers = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: 2 });
  const modeParams = (m: Mode) => ({ mgPerKg: numbers.format(MG_PER_KG[m]), capMg: numbers.format(SINGLE_DOSE_CAP_MG) });
  const isInvalid = (field: InputField) => errors.some((e) => e.field === field && e.ingredientId === undefined);
  const errorId = (field: InputField) => (isInvalid(field) ? `${idPrefix}-error-${field}` : undefined);
  const isChoiceCode = (e: InputError) =>
    e.code === 'form_choice_missing' || e.code === 'conflicting_choice' || e.code === 'unknown_extract';
  /** Errors about the form choice itself, shown on the radios. */
  const choiceErrors = (id: string) =>
    errors.filter(
      (e) => e.ingredientId === id && (isChoiceCode(e) || e.field === 'confirmedDefaults' || e.field === 'unknownExtracts'),
    );
  /** Errors about the typed label value, shown on its text field. */
  const valueErrors = (id: string) =>
    errors.filter((e) => e.ingredientId === id && e.field === 'overrides' && !isChoiceCode(e));
  const describedBy = (list: InputError[]) => list.map((e) => errorElementId(idPrefix, e)).join(' ') || undefined;

  // A rejected optional label value must be visible, so the details open on every submit that flags
  // one, even if the user collapsed them after the previous submit (review M1). Each submit hands in
  // a new errors array, so the effect runs once per submit.
  const optionalFlagged = optional.some((i) => valueErrors(i.id).length > 0);
  useEffect(() => {
    if (optionalFlagged) setOverridesOpen(true);
  }, [errors, optionalFlagged]);

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  // The one parse of the form, shared by the live report and the submit, so they cannot disagree.
  const input = useMemo(
    () =>
      toCalculatorInput(
        { screening, weightKg, mode, tolerance, baseId, moduleIds, capsuleSize, batchServings, labelValues, formChoices },
        dataset,
      ),
    [dataset, screening, weightKg, mode, tolerance, baseId, moduleIds, capsuleSize, batchServings, labelValues, formChoices],
  );

  // Report the input on every change. Effects of a discrete event (a keystroke, a click) are flushed
  // before the browser paints, so the caller never paints a label computed from the previous input.
  useEffect(() => {
    onInput?.(input);
  }, [onInput, input]);

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    onSubmit(input);
  }

  function labelValueField(i: Ingredient) {
    const errs = valueErrors(i.id);
    return (
      <label>
        {kindOf(i) === 'caffeine'
          ? t(locale, 'calc.override.caffeine', {
              name: i.name[locale],
              min: numbers.format(i.caffeineMgPerG!.min / 10),
              // A content above 100 % is a sourcing tolerance, not something to show (spec 12.6).
              max: numbers.format(Math.min(i.caffeineMgPerG!.max / 10, 100)),
              allowedMin: numbers.format(i.caffeineOverridePercent!.min),
              allowedMax: numbers.format(i.caffeineOverridePercent!.max),
            })
          : t(locale, 'calc.override.ratio', {
              name: i.name[locale],
              allowedMin: numbers.format(i.extractRatioOverride!.min),
              allowedMax: numbers.format(i.extractRatioOverride!.max),
            })}
        <input
          type="text"
          inputMode="decimal"
          required={i.formChoiceRequired === true}
          value={labelValues[i.id] ?? ''}
          aria-invalid={errs.length > 0 || undefined}
          aria-describedby={describedBy(errs)}
          onChange={(e) => setLabelValues((v) => ({ ...v, [i.id]: e.target.value }))}
        />
      </label>
    );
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
          <select
            value={baseId}
            onChange={(e) => {
              setBaseId(e.target.value);
              setLabelValues({});
              setFormChoices({});
            }}
          >
            {dataset.bases.map((b) => (
              <option key={b.id} value={b.id}>{b.name[locale]}</option>
            ))}
          </select>
        </label>
      )}

      {required.map((i) => {
        const choice = formChoices[i.id];
        // If the text field is not shown, its errors go to the radios so they are never lost.
        const errs = [...choiceErrors(i.id), ...(choice === 'extract' ? [] : valueErrors(i.id))];
        return (
          <fieldset key={i.id} className="calc-form-choice">
            <legend>{t(locale, 'calc.formChoice.legend', { name: i.name[locale] })}</legend>
            {FORM_CHOICES.map((c) => (
              <label key={c}>
                <input
                  type="radio"
                  name={`${idPrefix}-form-${i.id}`}
                  required
                  checked={choice === c}
                  aria-invalid={errs.length > 0 || undefined}
                  aria-describedby={describedBy(errs)}
                  onChange={() => setFormChoices((v) => ({ ...v, [i.id]: c }))}
                />
                {t(locale, `calc.formChoice.${kindOf(i)}.${c}`)}
              </label>
            ))}
            {choice === 'extract' && labelValueField(i)}
          </fieldset>
        );
      })}

      {optional.length > 0 && (
        <details className="calc-overrides" open={overridesOpen} onToggle={(e) => setOverridesOpen(e.currentTarget.open)}>
          <summary>{t(locale, 'calc.override.legend')}</summary>
          <fieldset>
            <legend>{t(locale, 'calc.override.legend')}</legend>
            <p>{t(locale, 'calc.override.intro')}</p>
            {optional.map((i) => (
              <div key={i.id}>{labelValueField(i)}</div>
            ))}
          </fieldset>
        </details>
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
