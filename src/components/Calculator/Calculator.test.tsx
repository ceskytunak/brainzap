// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { fixtureDataset } from '../../lib/calculator/__fixtures__/dataset';
import Calculator from './Calculator';
import CalculatorOutcomeView from './CalculatorOutcomeView';

afterEach(cleanup);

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
    expect(screen.getByRole('alert').textContent).toContain('Směs vám nemůžeme spočítat');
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
    expect(screen.getByRole('alert').textContent).toContain('Hmotnost musí být mezi 40 a 150 kg.');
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
    expect(screen.getByRole('alert').textContent).toContain('Hmotnost musí být mezi 40 a 150 kg.');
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

  test('the max warning is an alert without any button in it', async () => {
    await acknowledge();
    await userEvent.click(screen.getByLabelText(/^Max:/));
    await fillWeightAndSubmit('80');
    const warning = screen.getByText(/Režim Max obsahuje vysokou dávku kofeinu/);
    expect(warning.getAttribute('role')).toBe('alert');
    expect(warning.querySelector('button')).toBeNull();
    expect(warning.parentElement?.querySelector('p[role="alert"] ~ button')).toBeNull();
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
    render(<CalculatorOutcomeView outcome={{ kind: 'blocked', flags: [] }} dataset={fixtureDataset} locale="cs" />);
    expect(screen.getByText(/Zadání se nepodařilo bezpečně ověřit/)).toBeTruthy();
    expect(screen.queryByText(/zaškrtnutých situací/)).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });

  test('every outcome starts with a focusable h2', () => {
    render(<CalculatorOutcomeView outcome={{ kind: 'invalid', errors: [{ field: 'weightKg', code: 'out_of_range' }] }} dataset={fixtureDataset} locale="cs" />);
    expect(screen.getByRole('heading', { level: 2 }).getAttribute('tabindex')).toBe('-1');
  });
});
