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

/*
 * The default base here needs no form choice, so the label appears from the weight alone:
 * anhydrous 100, matcha 300, guarana 200 mg (s = 1). Balanced at 80 kg: 80 mg anhydrous × 1.015
 * + 240 mg matcha × 0.0518 + 160 mg guarana × 0.06 = 103.23 mg caffeine.
 */
const labelDataset: Dataset = structuredClone(fixtureDataset);
labelDataset.bases.unshift({
  ...structuredClone(fixtureDataset.bases[1]!),
  id: 'plain',
  name: { cs: 'Bez ženšenu' },
  recipe: [
    { ingredient: 'caffeine_anhydrous', mg: 100 },
    { ingredient: 'matcha', mg: 300 },
    { ingredient: 'guarana', mg: 200 },
  ],
});

async function open(data: Dataset = labelDataset) {
  render(<Calculator dataset={data} locale="cs" />);
  await userEvent.click(screen.getByRole('button', { name: 'Rozumím a chci pokračovat' }));
}

const panel = () => screen.getByRole('region', { name: 'Štítek směsi' });
const weight = () => screen.getByLabelText('Hmotnost (kg)');
/** The per-serving caffeine on the label, as printed: „(kofein nejvýše 140 mg v 1 dávce = …)“. */
const labelCaffeine = () => /\(kofein nejvýše ([\d,]+) mg v 1 dávce/.exec(panel().textContent ?? '')?.[1];

describe('live label panel (spec 13.1)', () => {
  test('shows the placeholder before any valid input', async () => {
    await open();
    expect(within(panel()).getByText(PLACEHOLDER)).toBeTruthy();
    expect(labelCaffeine()).toBeUndefined();
    expect(screen.queryByRole('button', { name: PRINT })).toBeNull();
  });

  test('has a heading and no live region', async () => {
    const { container } = render(<Calculator dataset={labelDataset} locale="cs" />);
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
    expect(labelCaffeine()).toBe('103,2');
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
  });

  test('with the published data the label waits for the ginseng and guarana choices', async () => {
    await open(publishedDataset);
    await userEvent.type(weight(), '80');
    expect(within(panel()).getByText(PLACEHOLDER)).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: /^Mletý sušený kořen/ }));
    expect(within(panel()).getByText(PLACEHOLDER)).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: /^Prášek s běžným obsahem kofeinu/ }));
    expect(within(panel()).getByText('obsahuje kofein – není vhodné pro děti a těhotné ženy')).toBeTruthy();
    expect(within(panel()).getByText('Neužívejte déle než 3 měsíce v kuse.')).toBeTruthy();
    expect(within(panel()).getByText('Vyrobeno dne: ________')).toBeTruthy();
    expect(within(panel()).getByText('Spotřebujte do: ________')).toBeTruthy();
  });

  test('with the published data the composition runs in descending mass, without B12 (spec 14.4)', async () => {
    await open(publishedDataset);
    await userEvent.type(weight(), '80');
    await userEvent.click(screen.getByRole('radio', { name: /^Mletý sušený kořen/ }));
    await userEvent.click(screen.getByRole('radio', { name: /^Prášek s běžným obsahem kofeinu/ }));
    // Balanced, spec 14.4: matcha 166.6, beetroot 120, ginseng 113.6, guarana 98.4, anhydrous 75.7, nicotinamide 22.7, B6 3.0 mg.
    expect(within(panel()).getByText(/^Složení: /).textContent).toBe(
      'Složení: matcha, červená řepa, ženšen pravý (kořen), guarana (semena), kofein bezvodý, nikotinamid (vitamin B3), vitamin B6 (pyridoxin), tobolka',
    );
    expect(within(panel()).getByText('Doporučené denní dávkování: 1 kapsle v 1 dávce, nejvýše 3× denně.')).toBeTruthy();
    expect(panel().textContent).not.toMatch(/B12|µg/);
  });

  test('the label disappears when the weight becomes invalid', async () => {
    await open();
    await userEvent.type(weight(), '80');
    expect(labelCaffeine()).toBe('103,2');
    await userEvent.type(weight(), 'k');
    expect(labelCaffeine()).toBeUndefined();
    expect(within(panel()).getByText(PLACEHOLDER)).toBeTruthy();
    expect(screen.queryByRole('button', { name: PRINT })).toBeNull();
  });

  test('the label disappears when a screening flag is ticked', async () => {
    await open();
    await userEvent.type(weight(), '80');
    expect(labelCaffeine()).toBe('103,2');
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
    expect(labelCaffeine()).toBe('103,2');
  });

  test.each([
    ['45', null],
    ['80', null],
    ['80,5', null],
    ['150', null],
    ['80', /^Max –/],
    ['80', /^Light –/],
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
