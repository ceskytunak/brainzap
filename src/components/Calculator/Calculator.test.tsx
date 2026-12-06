// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { fixtureDataset } from '../../lib/calculator/__fixtures__/dataset';
import Calculator from './Calculator';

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
    expect(screen.getByRole('alert').textContent).toContain('Směs vám nespočítáme');
    expect(screen.queryByRole('heading', { name: 'Vaše směs' })).toBeNull();
  });

  test('max mode always shows its warning', async () => {
    await acknowledge();
    await userEvent.click(screen.getByLabelText(/^Max:/));
    await fillWeightAndSubmit('80');
    expect(screen.getByText(/Režim Max obsahuje hodně kofeinu/)).toBeTruthy();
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
});
