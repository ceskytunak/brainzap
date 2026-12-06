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
  await page.getByRole('radio', { name: 'Prášek ze sušeného kořene (běžná forma)' }).check();
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toBeVisible();
  await expect(page.getByText('Navážka pro celou šarži')).toBeVisible();
});

test('label values from the package are used and echoed', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('80');
  await page.getByRole('radio', { name: 'Extrakt – zadám poměr z obalu' }).check();
  await page.getByLabel(/poměr extraktu/).fill('4');
  await page.locator('summary', { hasText: 'Údaje z obalu (nepovinné)' }).click();
  await page.getByLabel(/obsah kofeinu v %/).fill('99,7');
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toBeVisible();
  await expect(page.getByText(/Použité údaje z obalu: .*99,7 % kofeinu.*extrakt 4:1/)).toBeVisible();
  await expect(page.getByText('Ženšen pravý (kořen): 150 mg na dávku, odpovídá 600 mg sušeného kořene.')).toBeVisible();
});

test('the safety page is reachable from the footer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Bezpečnost' }).click();
  await expect(page).toHaveURL(/\/bezpecnost$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bezpečnost' })).toBeVisible();
});
