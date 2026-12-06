// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { calculate, type CalculatorInput, type CalculatorOutcome } from '../../lib/calculator';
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
    view({ ...baseInput, moduleIds: ['ginseng'] });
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
      [{ kind: 'unfeasible', reason: 'too_many_capsules', capsulesNeeded: 4 }, { ...baseInput, moduleIds: ['ginseng'] }],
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
