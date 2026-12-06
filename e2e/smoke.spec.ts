import { expect, test } from '@playwright/test';

test('home page links to the calculator and to safety', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'BrainZap!' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Spočítat směs' })).toHaveAttribute('href', '/michacka');
});

test('the calculator computes a blend in a real browser', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('80');
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toBeVisible();
  await expect(page.getByText('Navážka pro celou šarži')).toBeVisible();
});

test('the safety page is reachable from the footer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Bezpečnost' }).click();
  await expect(page).toHaveURL(/\/bezpecnost$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bezpečnost' })).toBeVisible();
});
