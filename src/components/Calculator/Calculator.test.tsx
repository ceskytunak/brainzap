// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { calculate, type CalculatorInput, type CalculatorOutcome, type InputError } from '../../lib/calculator';
import { fixtureDataset } from '../../lib/calculator/__fixtures__/dataset';
import Calculator from './Calculator';
import { t } from '../../i18n/ui';
import CalculatorOutcomeView from './CalculatorOutcomeView';

afterEach(cleanup);

const baseInput: CalculatorInput = {
  weightKg: 80,
  mode: 'balanced',
  tolerance: 'normal',
  screening: [],
  baseId: 'easy',
  moduleIds: [],
  capsuleSize: '00',
  batchServings: 60,
};

const outcomeText = () => document.querySelector('section')?.textContent ?? '';

async function acknowledge() {
  render(<Calculator dataset={fixtureDataset} locale="cs" />);
  await userEvent.click(screen.getByRole('button', { name: 'Rozumím a chci pokračovat' }));
}

async function fillWeightAndSubmit(weight: string) {
  await userEvent.type(screen.getByLabelText('Hmotnost (kg)'), weight);
  await userEvent.click(screen.getByRole('button', { name: 'Spočítat směs' }));
}

describe('Calculator', () => {
  test('shows nothing to calculate before the disclaimer is acknowledged', () => {
    render(<Calculator dataset={fixtureDataset} locale="cs" />);
    expect(screen.queryByLabelText('Hmotnost (kg)')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Spočítat směs' })).toBeNull();
  });

  test('computes a blend after acknowledgement', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80');
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
    expect(screen.getByText('129,2–140 mg')).toBeTruthy();
  });

  test('a screening flag blocks the result visibly', async () => {
    await acknowledge();
    await userEvent.click(screen.getByLabelText('Je mi méně než 18 let'));
    await fillWeightAndSubmit('80');
    expect(outcomeText()).toContain('Směs vám nemůžeme spočítat');
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
  });

  test('max mode always shows its warning', async () => {
    await acknowledge();
    await userEvent.click(screen.getByLabelText(/^Max:/));
    await fillWeightAndSubmit('80');
    expect(screen.getByText(/Režim Max obsahuje vysokou dávku kofeinu/)).toBeTruthy();
  });

  test('an out-of-range weight is explained, not computed', async () => {
    await acknowledge();
    await fillWeightAndSubmit('30');
    expect(outcomeText()).toContain('Hmotnost musí být mezi 40 a 150 kg.');
  });

  test('a Czech decimal comma is accepted', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80,0');
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
  });

  test('ticking a screening flag after a result clears the stale result', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80');
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
    await userEvent.click(screen.getByLabelText('Je mi méně než 18 let'));
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
  });

  test('changing the weight after a result clears the earlier numbers', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80');
    expect(screen.getByText('129,2–140 mg')).toBeTruthy();
    await userEvent.clear(screen.getByLabelText('Hmotnost (kg)'));
    await userEvent.type(screen.getByLabelText('Hmotnost (kg)'), '45');
    expect(screen.queryByText('129,2–140 mg')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
  });

  test('ticking and unticking a flag still lets the result render', async () => {
    await acknowledge();
    const flag = screen.getByLabelText('Je mi méně než 18 let');
    await userEvent.click(flag);
    await userEvent.click(flag);
    await fillWeightAndSubmit('80');
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
  });

  test('the result states what it was computed for', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80');
    expect(screen.getByText(/Spočítáno pro hmotnost 80 kg/)).toBeTruthy();
  });

  test.each(['80kg', '1e2', '80,5,3', '100abc'])('weight "%s" is rejected, not computed', async (w) => {
    await acknowledge();
    await fillWeightAndSubmit(w);
    expect(outcomeText()).toContain('Hmotnost musí být mezi 40 a 150 kg.');
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
  });

  test('a weight with one decimal comma digit computes', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80,5');
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
  });

  test('the invalid weight field is flagged for assistive tech', async () => {
    await acknowledge();
    await fillWeightAndSubmit('30');
    expect(screen.getByLabelText('Hmotnost (kg)').getAttribute('aria-invalid')).toBe('true');
  });

  test('focus moves to the outcome heading after submit', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Vaše směs' }));
  });

  test('focus moves into the form after acknowledgement', async () => {
    await acknowledge();
    expect(document.activeElement?.tagName).toBe('LEGEND');
  });

  test('the max warning is plain text that describes the focused heading and cannot be dismissed', async () => {
    await acknowledge();
    await userEvent.click(screen.getByLabelText(/^Max:/));
    await fillWeightAndSubmit('80');
    const heading = screen.getByRole('heading', { name: 'Vaše směs', description: /Režim Max obsahuje vysokou dávku kofeinu/ });
    expect(document.activeElement).toBe(heading);
    const warning = screen.getByText(/Režim Max obsahuje vysokou dávku kofeinu/);
    expect(warning.textContent).toContain('Upozornění:');
    await userEvent.keyboard('{Escape}');
    expect(screen.getByText(/Režim Max obsahuje vysokou dávku kofeinu/)).toBeTruthy();
    const section = heading.closest('section') as HTMLElement;
    expect(section.querySelector('button, a')).toBeNull();
  });

  test('the outcome is announced through focus only: no alert roles, no live region', async () => {
    const { container } = render(<Calculator dataset={fixtureDataset} locale="cs" />);
    await userEvent.click(screen.getByRole('button', { name: 'Rozumím a chci pokračovat' }));
    await userEvent.click(screen.getByLabelText(/^Max:/));
    await fillWeightAndSubmit('80');
    expect(container.querySelector('[role="alert"], [role="note"]')).toBeNull();
    expect(container.querySelector('[aria-live], [aria-atomic]')).toBeNull();
    await userEvent.click(screen.getByLabelText('Je mi méně než 18 let'));
    await userEvent.click(screen.getByRole('button', { name: 'Spočítat směs' }));
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(document.activeElement?.tagName).toBe('H2');
  });

  test('the weight echo keeps two decimals', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80,25');
    expect(screen.getByText(/Spočítáno pro hmotnost 80,25 kg/)).toBeTruthy();
  });

  test('invalid errors are linked to the field through scoped ids', async () => {
    await acknowledge();
    await fillWeightAndSubmit('30');
    const input = screen.getByLabelText('Hmotnost (kg)');
    const ids = (input.getAttribute('aria-describedby') ?? '').split(' ');
    const errorId = ids.find((id) => id.includes('weightKg')) as string;
    expect(errorId).toBeTruthy();
    expect(errorId).not.toBe('calc-error-weightKg');
    expect(document.getElementById(errorId)?.textContent).toContain('Hmotnost musí být');
  });

  test('the dilution warning renders without naming matcha', async () => {
    await acknowledge();
    await fillWeightAndSubmit('80');
    const warning = screen.getByText(/postupné ředění/);
    expect(warning.textContent).not.toMatch(/match/i);
  });

  test('mode labels show the numbers from the calculator constants', async () => {
    await acknowledge();
    expect(screen.getByLabelText(/^Max:.*3 mg\/kg, nejvýše 200 mg/)).toBeTruthy();
  });

  test('a blocked outcome renders no result', async () => {
    await acknowledge();
    await userEvent.click(screen.getByLabelText('Je mi méně než 18 let'));
    await fillWeightAndSubmit('80');
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
    expect(screen.queryByText(/mg$/)).toBeNull();
  });
});

describe('CalculatorOutcomeView', () => {
  test('blocked with no flags shows the generic message', () => {
    render(<CalculatorOutcomeView outcome={{ kind: 'blocked', flags: [] }} dataset={fixtureDataset} locale="cs" input={baseInput} idPrefix="t" />);
    expect(screen.getByText(/Zadání se nepodařilo bezpečně ověřit/)).toBeTruthy();
    expect(screen.queryByText(/zaškrtnutých situací/)).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });

  test.each([
    [['under_18'] as const, /může být kofein i další složky/],
    [[] as const, /Zadání se nepodařilo bezpečně ověřit/],
  ])('the blocked heading is described by the reason (%j)', (flags, reason) => {
    render(<CalculatorOutcomeView outcome={{ kind: 'blocked', flags: [...flags] }} dataset={fixtureDataset} locale="cs" input={baseInput} idPrefix="t" />);
    expect(screen.getByRole('heading', { level: 2, description: reason })).toBeTruthy();
  });

  test('every outcome starts with a focusable h2', () => {
    render(<CalculatorOutcomeView outcome={{ kind: 'invalid', errors: [{ field: 'weightKg', code: 'out_of_range' }] }} dataset={fixtureDataset} locale="cs" input={baseInput} idPrefix="t" />);
    expect(screen.getByRole('heading', { level: 2 }).getAttribute('tabindex')).toBe('-1');
  });
});

describe('unfeasible advice', () => {
  const outcome: CalculatorOutcome = { kind: 'unfeasible', reason: 'too_many_capsules', capsulesNeeded: 4 };
  const view = (input: CalculatorInput) =>
    render(<CalculatorOutcomeView outcome={outcome} dataset={fixtureDataset} locale="cs" input={input} idPrefix="t" />);

  test('with modules it suggests removing one', () => {
    view({ ...baseInput, moduleIds: ['bacopa'] });
    expect(screen.getByText(/Odeberte některý modul/)).toBeTruthy();
  });

  test('without modules it does not mention removing a module', () => {
    view({ ...baseInput, moduleIds: [], capsuleSize: '0' });
    const text = screen.getByRole('heading').parentElement?.textContent ?? '';
    expect(text).toContain('Zkuste nižší režim.');
    expect(text).not.toContain('modul');
    expect(text.match(/Větší kapsle \(00\)/g)).toHaveLength(1);
    expect(text).not.toContain('větší kapsli');
  });

  test('with the 00 capsule there is no larger-capsule advice at all', () => {
    view({ ...baseInput, moduleIds: [], capsuleSize: '00' });
    const text = screen.getByRole('heading').parentElement?.textContent ?? '';
    expect(text).not.toMatch(/větší kapsl/i);
    expect(text).not.toContain('Větší kapsle');
  });
});

describe('placeholders', () => {
  test('no outcome leaves an unreplaced {placeholder} in the text', () => {
    const okInput = baseInput;
    const maxInput: CalculatorInput = { ...baseInput, mode: 'max' };
    const outcomes: [CalculatorOutcome, CalculatorInput][] = [
      [calculate(okInput, fixtureDataset), okInput],
      [calculate(maxInput, fixtureDataset), maxInput],
      [{ kind: 'unfeasible', reason: 'too_many_capsules', capsulesNeeded: 4 }, { ...baseInput, moduleIds: ['bacopa'] }],
      [{ kind: 'unfeasible', reason: 'too_many_capsules', capsulesNeeded: 4 }, baseInput],
      [{ kind: 'unfeasible', reason: 'daily_limit_below_one' }, baseInput],
      [{ kind: 'invalid', errors: [{ field: 'weightKg', code: 'out_of_range' }, { field: 'batchServings', code: 'not_integer' }] }, baseInput],
      [{ kind: 'blocked', flags: ['under_18'] }, baseInput],
      [{ kind: 'blocked', flags: [] }, baseInput],
    ];
    for (const [outcome, input] of outcomes) {
      const { container, unmount } = render(
        <CalculatorOutcomeView outcome={outcome} dataset={fixtureDataset} locale="cs" input={input} idPrefix="t" />,
      );
      expect(container.textContent).not.toContain('{');
      unmount();
    }
  });

  test('t() throws when a placeholder is left unreplaced', () => {
    expect(() => t('cs', 'calc.weight.hint')).toThrow(/placeholder/i);
  });
});

describe('fill weight per capsule', () => {
  test('80 kg balanced shows the per-capsule sum rounded to whole mg', () => {
    const outcome = calculate(baseInput, fixtureDataset);
    if (outcome.kind !== 'ok') throw new Error('expected ok outcome');
    const sum = outcome.result.perCapsule.reduce((s, a) => s + a.mg, 0);
    const expected = t('cs', 'calc.result.fillPerCapsule', { mg: new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 }).format(sum) });
    render(<CalculatorOutcomeView outcome={outcome} dataset={fixtureDataset} locale="cs" input={baseInput} idPrefix="t" />);
    expect(screen.getByText(expected)).toBeTruthy();
  });
});

test('the ulcer / hyperthyroidism question blocks the result', async () => {
  await acknowledge();
  await userEvent.click(screen.getByRole('checkbox', { name: /vředovou chorobu žaludku nebo dvanáctníku/ }));
  await fillWeightAndSubmit('80');
  expect(screen.getByRole('heading', { name: 'Směs vám nemůžeme spočítat' })).toBeTruthy();
  expect(screen.queryByText('Vaše směs')).toBeNull();
});

describe('form choice and label values (spec 12.2, 12.5)', () => {
  const POWDER = 'Mletý sušený kořen – na obalu není slovo „extrakt“ ani poměr (např. 4:1)';
  const EXTRACT = 'Extrakt – na obalu je poměr, např. 4:1';
  const UNKNOWN = 'Extrakt bez uvedeného poměru';
  const caffeineField = () => screen.getByLabelText(/Kofein bezvodý: obsah kofeinu v %/) as HTMLInputElement;
  const ratioField = () => screen.getByLabelText(/Ženšen: poměr extraktu/) as HTMLInputElement;
  const submit = () => userEvent.click(screen.getByRole('button', { name: 'Spočítat směs' }));

  async function openWith(baseName: string) {
    await acknowledge();
    await userEvent.selectOptions(screen.getByLabelText('Základ'), baseName);
    await userEvent.type(screen.getByLabelText('Hmotnost (kg)'), '80');
  }

  test('a required ingredient gets a radio group outside the optional details, with nothing preselected', async () => {
    await openWith('Se ženšenem');
    const group = screen.getByRole('group', { name: 'Ženšen: jakou formu máte?' });
    expect(group.closest('details')).toBeNull();
    const powder = screen.getByRole('radio', { name: POWDER }) as HTMLInputElement;
    const extract = screen.getByRole('radio', { name: EXTRACT }) as HTMLInputElement;
    const unknown = screen.getByRole('radio', { name: UNKNOWN }) as HTMLInputElement;
    expect(screen.getAllByRole('radio', { name: /./ }).filter((r) => group.contains(r))).toHaveLength(3);
    expect(powder.checked).toBe(false);
    expect(extract.checked).toBe(false);
    expect(unknown.checked).toBe(false);
    expect(powder.required).toBe(true);
    expect(screen.queryByLabelText(/Ženšen: poměr extraktu/)).toBeNull();
    await userEvent.click(extract);
    expect(ratioField().closest('details')).toBeNull();
    expect(group.contains(ratioField())).toBe(true);
  });

  test('the optional details offer only the chosen base’s other overridable ingredients', async () => {
    await openWith('Se ženšenem');
    const details = caffeineField().closest('details') as HTMLDetailsElement;
    expect(details).toBeTruthy();
    expect(details.querySelector('summary')?.textContent).toBe('Údaje z obalu (nepovinné)');
    expect(screen.queryByLabelText(/Guarana: obsah kofeinu/)).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('Základ'), 'Easy');
    expect(screen.getByLabelText(/Guarana: obsah kofeinu v %/)).toBeTruthy();
    expect(screen.queryByRole('group', { name: /jakou formu máte/ })).toBeNull();
  });

  test('without a form choice the result is not computed and the group is flagged', async () => {
    await openWith('Se ženšenem');
    await submit();
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
    const message = screen.getByText('Ženšen: vyberte, jakou formu máte.');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Zkontrolujte prosím zadání' }));
    for (const name of [POWDER, EXTRACT, UNKNOWN]) {
      const radio = screen.getByRole('radio', { name });
      expect(radio.getAttribute('aria-invalid')).toBe('true');
      expect((radio.getAttribute('aria-describedby') ?? '').split(' ')).toContain(message.id);
    }
    expect(caffeineField().getAttribute('aria-invalid')).toBeNull();
    expect(screen.getByLabelText('Hmotnost (kg)').getAttribute('aria-invalid')).toBeNull();
  });

  test('choosing an extract without a stated ratio refuses the calculation and says why (spec 12.6)', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: UNKNOWN }));
    expect(screen.queryByLabelText(/Ženšen: poměr extraktu/)).toBeNull();
    await submit();
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
    const message = screen.getByText(
      'Ženšen: extrakt bez uvedeného poměru nelze bezpečně dávkovat. Pro takový výrobek směs nepočítejte.',
    );
    for (const name of [POWDER, EXTRACT, UNKNOWN]) {
      const radio = screen.getByRole('radio', { name });
      expect(radio.getAttribute('aria-invalid')).toBe('true');
      expect((radio.getAttribute('aria-describedby') ?? '').split(' ')).toContain(message.id);
    }
  });

  test('choosing the extract reveals the ratio field and computes with it', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: EXTRACT }));
    await userEvent.type(ratioField(), '4');
    await submit();
    expect(screen.getByText('Ženšen: 100 mg na dávku, odpovídá 400 mg sušeného kořene.')).toBeTruthy();
  });

  test('choosing the powder computes, lists the fixed active and echoes no label values', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: POWDER }));
    await submit();
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
    expect(screen.getByText('Ženšen: 400 mg na dávku, odpovídá 400 mg sušeného kořene.')).toBeTruthy();
    expect(screen.queryByText(/Použité údaje z obalu/)).toBeNull();
  });

  test('label values are used and echoed, with the accuracy note', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: EXTRACT }));
    await userEvent.type(ratioField(), '4');
    await userEvent.type(caffeineField(), '99,7');
    await submit();
    expect(within(screen.getByRole('region', { name: 'Vaše směs' })).getByText(/Použité údaje z obalu: Kofein bezvodý 99,7 % kofeinu, Ženšen extrakt 4:1\./)).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Vaše směs' })).getByText(/Výsledek je přesný jen tak, jak přesný je údaj na obalu\./)).toBeTruthy();
    expect(screen.getByText('Ženšen: 100 mg na dávku, odpovídá 400 mg sušeného kořene.')).toBeTruthy();
    // 99.7 % lies inside the sourced 98.5–101.5 %, so the default maximum applies (spec 12.6):
    // 140 / 1015 g × 985 mg/g = 135.86 mg → "135,9–140 mg".
    expect(screen.getByText('135,9–140 mg')).toBeTruthy();
  });

  test('the caffeine label shows the default content at most 100 % (spec 12.6)', async () => {
    await openWith('Se ženšenem');
    expect(caffeineField().closest('label')!.textContent).toBe(
      'Kofein bezvodý: obsah kofeinu v % (výchozí 98,5–100 %, povoleno 90–100 %)',
    );
  });

  test('a label value outside the sourced range is exact and collapses the range', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: POWDER }));
    await userEvent.type(caffeineField(), '95');
    await submit();
    expect(screen.getByText('140–140 mg')).toBeTruthy();
  });

  test('an extract without a ratio is explained on the ratio field', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: EXTRACT }));
    await submit();
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
    const message = screen.getByText(/Ženšen: poměr extraktu musí být číslo od 1 do 7\./);
    expect(ratioField().getAttribute('aria-invalid')).toBe('true');
    expect((ratioField().getAttribute('aria-describedby') ?? '').split(' ')).toContain(message.id);
    expect(screen.getByRole('radio', { name: EXTRACT }).getAttribute('aria-invalid')).toBeNull();
  });

  test.each(['120', '99%', '99,7,1'])('caffeine label value "%s" is explained for that ingredient, not computed', async (value) => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: POWDER }));
    await userEvent.type(caffeineField(), value);
    await submit();
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
    const message = screen.getByText('Kofein bezvodý: obsah kofeinu musí být číslo od 90 do 100 %.');
    expect(caffeineField().getAttribute('aria-invalid')).toBe('true');
    expect((caffeineField().getAttribute('aria-describedby') ?? '').split(' ')).toContain(message.id);
    expect((caffeineField().closest('details') as HTMLDetailsElement).open).toBe(true);
    expect(screen.getByRole('radio', { name: POWDER }).getAttribute('aria-invalid')).toBeNull();
  });

  test('the optional details reopen on every submit that flags one of their fields (review M1)', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: POWDER }));
    await userEvent.type(caffeineField(), '120');
    await submit();
    const details = caffeineField().closest('details') as HTMLDetailsElement;
    expect(details.open).toBe(true);
    await userEvent.click(details.querySelector('summary')!);
    expect(details.open).toBe(false);
    await submit(); // without editing anything
    expect(screen.getByText('Kofein bezvodý: obsah kofeinu musí být číslo od 90 do 100 %.')).toBeTruthy();
    expect(details.open).toBe(true);
  });

  test('a ratio typed for the extract is not used after switching back to the root powder (review M7)', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: EXTRACT }));
    await userEvent.type(ratioField(), '4');
    await userEvent.click(screen.getByRole('radio', { name: POWDER }));
    await submit();
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
    expect(screen.queryByText(/Použité údaje z obalu/)).toBeNull();
    expect(screen.getByText('Ženšen: 400 mg na dávku, odpovídá 400 mg sušeného kořene.')).toBeTruthy();
  });

  test('changing the base clears label values and form choices', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: EXTRACT }));
    await userEvent.type(ratioField(), '4');
    await userEvent.type(caffeineField(), '95');
    await userEvent.selectOptions(screen.getByLabelText('Základ'), 'Easy');
    expect(caffeineField().value).toBe('');
    await userEvent.selectOptions(screen.getByLabelText('Základ'), 'Se ženšenem');
    expect((screen.getByRole('radio', { name: EXTRACT }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole('radio', { name: POWDER }) as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByLabelText(/Ženšen: poměr extraktu/)).toBeNull();
    expect(caffeineField().value).toBe('');
  });

  test('changing the form choice after a result clears the result', async () => {
    await openWith('Se ženšenem');
    await userEvent.click(screen.getByRole('radio', { name: POWDER }));
    await submit();
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: EXTRACT }));
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
  });
});

describe('ingredient errors in the outcome view', () => {
  const view = (errors: InputError[]) =>
    render(<CalculatorOutcomeView outcome={{ kind: 'invalid', errors }} dataset={fixtureDataset} locale="cs" input={baseInput} idPrefix="t" />);

  test('each error names its ingredient and gets its own id', () => {
    view([
      { field: 'overrides', code: 'form_choice_missing', ingredientId: 'panax_ginseng' },
      { field: 'overrides', code: 'out_of_range', ingredientId: 'guarana' },
      { field: 'overrides', code: 'not_overridable', ingredientId: 'matcha' },
    ]);
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      'Ženšen: vyberte, jakou formu máte.',
      'Guarana: obsah kofeinu musí být číslo od 1 do 50 %.',
      'Matcha: tento údaj z obalu nelze použít. Obnovte prosím stránku.',
    ]);
    expect(new Set(items.map((li) => li.id)).size).toBe(3);
  });

  test('an override error without an ingredient falls back to the generic message', () => {
    view([{ field: 'overrides', code: 'not_overridable' }]);
    expect(screen.getByText('Některý údaj z obalu je mimo povolený rozsah nebo ho nelze použít.')).toBeTruthy();
  });

  test('no ingredient outcome leaves an unreplaced placeholder', () => {
    const input: CalculatorInput = {
      ...baseInput,
      baseId: 'with_ginseng',
      overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 95 }, { ingredientId: 'panax_ginseng', extractRatio: 2 }],
    };
    const outcome = calculate(input, fixtureDataset);
    expect(outcome.kind).toBe('ok');
    const { container, unmount } = render(
      <CalculatorOutcomeView outcome={outcome} dataset={fixtureDataset} locale="cs" input={input} idPrefix="t" />,
    );
    expect(container.textContent).toContain('Ženšen: 200 mg na dávku, odpovídá 400 mg sušeného kořene.');
    expect(container.textContent).not.toContain('{');
    unmount();
    view([
      { field: 'overrides', code: 'duplicate', ingredientId: 'panax_ginseng' },
      { field: 'confirmedDefaults', code: 'not_overridable', ingredientId: 'panax_ginseng' },
      { field: 'confirmedDefaults', code: 'not_overridable' },
    ]);
    expect(document.body.textContent).not.toContain('{');
  });
});

describe('conflicting form choice (review F3)', () => {
  test('the outcome view names the ingredient and asks for one form', () => {
    render(
      <CalculatorOutcomeView
        outcome={{ kind: 'invalid', errors: [{ field: 'overrides', code: 'conflicting_choice', ingredientId: 'panax_ginseng' }] }}
        dataset={fixtureDataset}
        locale="cs"
        input={baseInput}
        idPrefix="t"
      />,
    );
    expect(screen.getByRole('listitem').textContent).toBe('Ženšen: zvolte buď prášek, nebo extrakt, ne obojí.');
  });
});

describe('batch amounts below 1 g (review F1)', () => {
  test('are shown in whole mg; amounts from 1 g up stay in g with two decimals', () => {
    // easy + B vitamins, batch 60: B6 1.4 mg × 60 = 84 mg = 0.084 g; caffeine 124.1379 mg × 60 = 7.448 g → 7.44 g.
    const input: CalculatorInput = { ...baseInput, moduleIds: ['b_vitamins'] };
    const outcome = calculate(input, fixtureDataset);
    expect(outcome.kind).toBe('ok');
    render(<CalculatorOutcomeView outcome={outcome} dataset={fixtureDataset} locale="cs" input={input} idPrefix="t" />);
    const row = (name: string) => screen.getAllByRole('row').filter((tr) => tr.textContent?.startsWith(name)).at(-1)!;
    expect(row('Vitamin B6').lastElementChild?.textContent).toBe('84 mg');
    expect(row('Kofein bezvodý').lastElementChild?.textContent).toBe('7,44 g');
  });
});

test('the ratio label shows no default, since it appears only for the extract (review F8)', async () => {
  await acknowledge();
  await userEvent.selectOptions(screen.getByLabelText('Základ'), 'Se ženšenem');
  await userEvent.click(screen.getByRole('radio', { name: 'Extrakt – na obalu je poměr, např. 4:1' }));
  const label = screen.getByLabelText(/Ženšen: poměr extraktu/).closest('label')!;
  expect(label.textContent).toBe('Ženšen: poměr extraktu z obalu, např. 4 pro 4:1 (povoleno 1–7)');
});

describe('form choice for a caffeine source (spec 12.6)', () => {
  const data = structuredClone(fixtureDataset);
  data.ingredients.find((i) => i.id === 'guarana')!.formChoiceRequired = true;
  const POWDER = 'Prášek s běžným obsahem kofeinu – na obalu není uveden jiný obsah';
  const EXTRACT = 'Extrakt – na obalu je obsah kofeinu v %';
  const UNKNOWN = 'Extrakt bez uvedeného obsahu';

  async function open() {
    render(<Calculator dataset={data} locale="cs" />);
    await userEvent.click(screen.getByRole('button', { name: 'Rozumím a chci pokračovat' }));
    await userEvent.type(screen.getByLabelText('Hmotnost (kg)'), '80');
  }
  const submit = () => userEvent.click(screen.getByRole('button', { name: 'Spočítat směs' }));

  test('the group offers the three caffeine options, nothing preselected', async () => {
    await open();
    const group = screen.getByRole('group', { name: 'Guarana: jakou formu máte?' });
    for (const name of [POWDER, EXTRACT, UNKNOWN]) {
      const radio = screen.getByRole('radio', { name }) as HTMLInputElement;
      expect(group.contains(radio)).toBe(true);
      expect(radio.checked).toBe(false);
    }
  });

  test('the powder computes', async () => {
    await open();
    await userEvent.click(screen.getByRole('radio', { name: POWDER }));
    await submit();
    expect(screen.getByRole('heading', { name: 'Vaše směs' })).toBeTruthy();
  });

  test('the extract asks for the content and uses it', async () => {
    await open();
    await userEvent.click(screen.getByRole('radio', { name: EXTRACT }));
    await userEvent.type(screen.getByLabelText(/Guarana: obsah kofeinu v %/), '10');
    await submit();
    expect(within(screen.getByRole('region', { name: 'Vaše směs' })).getByText(/Použité údaje z obalu: Guarana 10 % kofeinu\./)).toBeTruthy();
  });

  test('an extract without a stated content refuses the calculation', async () => {
    await open();
    await userEvent.click(screen.getByRole('radio', { name: UNKNOWN }));
    await submit();
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
    expect(
      screen.getByText('Guarana: extrakt bez uvedeného obsahu kofeinu nelze bezpečně dávkovat. Pro takový výrobek směs nepočítejte.'),
    ).toBeTruthy();
  });
});
