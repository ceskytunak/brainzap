// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { dataset as publishedDataset } from '../../data/load';
import type { Dataset } from '../../data/schema';
import { fixtureDataset } from '../../lib/calculator/__fixtures__/dataset';
import Calculator from './Calculator';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PLACEHOLDER = 'Vyplňte formulář a štítek se objeví zde.';
const PRINT = 'Vytisknout štítek';

async function open(data: Dataset = fixtureDataset) {
  render(<Calculator dataset={data} locale="cs" />);
  await userEvent.click(screen.getByRole('button', { name: 'Rozumím a chci pokračovat' }));
}

const panel = () => screen.getByRole('region', { name: 'Štítek směsi' });
const weight = () => screen.getByLabelText('Hmotnost (kg)');
/** The per-serving caffeine on the label, as printed: „(kofein 140 mg v 1 dávce = …)“. */
const labelCaffeine = () => /\(kofein ([\d,]+) mg v 1 dávce/.exec(panel().textContent ?? '')?.[1];

describe('live label panel (spec 13.1)', () => {
  test('shows the placeholder before any valid input', async () => {
    await open();
    expect(within(panel()).getByText(PLACEHOLDER)).toBeTruthy();
    expect(labelCaffeine()).toBeUndefined();
    expect(screen.queryByRole('button', { name: PRINT })).toBeNull();
  });

  test('has a heading and no live region', async () => {
    const { container } = render(<Calculator dataset={fixtureDataset} locale="cs" />);
    await userEvent.click(screen.getByRole('button', { name: 'Rozumím a chci pokračovat' }));
    expect(within(panel()).getByRole('heading', { name: 'Štítek směsi' })).toBeTruthy();
    await userEvent.type(weight(), '80');
    expect(container.querySelector('[aria-live], [aria-atomic], [role="status"], [role="alert"]')).toBeNull();
  });

  test('the label appears while a valid weight is typed, before submit', async () => {
    await open();
    await userEvent.type(weight(), '8');
    expect(within(panel()).getByText(PLACEHOLDER)).toBeTruthy();
    await userEvent.type(weight(), '0');
    expect(within(panel()).queryByText(PLACEHOLDER)).toBeNull();
    expect(within(panel()).getByText('Domácí kofeinová směs – není určeno k prodeji ani předání')).toBeTruthy();
    expect(labelCaffeine()).toBe('140');
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
  });

  test('with the published data the label waits for the ginseng choice', async () => {
    await open(publishedDataset);
    await userEvent.type(weight(), '80');
    expect(within(panel()).getByText(PLACEHOLDER)).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: /^Mletý sušený kořen/ }));
    expect(within(panel()).getByText('obsahuje kofein – není vhodné pro děti a těhotné ženy')).toBeTruthy();
    expect(within(panel()).getByText('Neužívejte déle než 3 měsíce v kuse.')).toBeTruthy();
    expect(within(panel()).getByText('Vyrobeno dne: ________')).toBeTruthy();
    expect(within(panel()).getByText('Spotřebujte do: ________')).toBeTruthy();
  });

  test('the label disappears when the weight becomes invalid', async () => {
    await open();
    await userEvent.type(weight(), '80');
    expect(labelCaffeine()).toBe('140');
    await userEvent.type(weight(), 'k');
    expect(labelCaffeine()).toBeUndefined();
    expect(within(panel()).getByText(PLACEHOLDER)).toBeTruthy();
    expect(screen.queryByRole('button', { name: PRINT })).toBeNull();
  });

  test('the label disappears when a screening flag is ticked', async () => {
    await open();
    await userEvent.type(weight(), '80');
    expect(labelCaffeine()).toBe('140');
    await userEvent.click(screen.getByLabelText('Je mi méně než 18 let'));
    expect(labelCaffeine()).toBeUndefined();
    expect(within(panel()).getByText(PLACEHOLDER)).toBeTruthy();
  });

  test('a half-typed label value hides the label instead of using the default', async () => {
    await open();
    await userEvent.type(weight(), '80');
    await userEvent.type(screen.getByLabelText(/Kofein bezvodý: obsah kofeinu v %/), '9');
    expect(labelCaffeine()).toBeUndefined();
    await userEvent.type(screen.getByLabelText(/Kofein bezvodý: obsah kofeinu v %/), '5');
    expect(labelCaffeine()).toBe('140');
  });

  test.each([
    ['45', null],
    ['80', null],
    ['80,5', null],
    ['150', null],
    ['80', /^Max:/],
    ['80', /^Light:/],
    ['62', /^Citlivě/],
  ])('after submit the label caffeine equals the result maximum (weight %s, %s)', async (w, option) => {
    await open();
    if (option !== null) await userEvent.click(screen.getByLabelText(option));
    await userEvent.type(weight(), w);
    const before = labelCaffeine();
    await userEvent.click(screen.getByRole('button', { name: 'Spočítat směs' }));
    const result = screen.getByRole('region', { name: 'Vaše směs' });
    const range = /([\d,]+)–([\d,]+) mg/.exec(result.textContent ?? '');
    expect(range).not.toBeNull();
    expect(labelCaffeine()).toBe(range![2]);
    expect(before).toBe(range![2]);
  });

  test('the print button prints and is shown only with a label', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    await open();
    expect(screen.queryByRole('button', { name: PRINT })).toBeNull();
    await userEvent.type(weight(), '80');
    await userEvent.click(within(panel()).getByRole('button', { name: PRINT }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  test('the panel sits between the form and the result', async () => {
    await open();
    await userEvent.type(weight(), '80');
    await userEvent.click(screen.getByRole('button', { name: 'Spočítat směs' }));
    const form = document.querySelector('form')!;
    const result = screen.getByRole('region', { name: 'Vaše směs' });
    expect(form.compareDocumentPosition(panel()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(panel().compareDocumentPosition(result) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
