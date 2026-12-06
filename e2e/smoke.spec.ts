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
  await page.getByRole('radio', { name: /^Mletý sušený kořen/ }).check();
  await page.getByRole('radio', { name: /^Prášek s běžným obsahem kofeinu/ }).check();
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toBeVisible();
  await expect(page.getByText('Navážka pro celou šarži')).toBeVisible();
  // v3 (spec 14.1): one 00 capsule per serving, so neither a capsule-size select nor a module section.
  const result = page.getByRole('region', { name: 'Vaše směs' });
  await expect(result.getByText('1 kapsle v 1 dávce, nejvýše 3× denně')).toBeVisible();
  await expect(page.getByLabel('Velikost kapsle')).toHaveCount(0);
  await expect(page.getByRole('group', { name: /modul/i })).toHaveCount(0);
  await expect(page.getByText(/Hmotnost a snášenlivost slouží jen ke kontrole bezpečnostních limitů/)).toBeVisible();
});

test('there is no modules page and no nav link to it (spec 14.5, owner 2026-12-07)', async ({ page }) => {
  const response = await page.goto('/moduly');
  expect(response?.status()).toBe(404);
  await page.goto('/');
  await expect(page.getByRole('navigation').getByRole('link', { name: /modul/i })).toHaveCount(0);
});

test('a mode too strong for the weight is reduced, not refused (spec 14.3)', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('50');
  await page.getByRole('radio', { name: /^Max –/ }).check();
  await page.getByRole('radio', { name: /^Citlivě/ }).check();
  await page.getByRole('radio', { name: /^Mletý sušený kořen/ }).check();
  await page.getByRole('radio', { name: /^Prášek s běžným obsahem kofeinu/ }).check();
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  // Cap 3 × 0.7 × 50 = 105 mg; f = 105 / 114.223 = 0.91925.
  const result = page.getByRole('region', { name: 'Vaše směs' });
  await expect(
    result.getByText('Upraveno: 91,9 % účinné směsi místo 100,0 % (důvod: limit kofeinu na dávku). Doporučujeme režim Balanced.'),
  ).toBeVisible();
  await expect(result.getByText('Při hmotnosti pod 60 kg doporučujeme režim Light.')).toBeVisible();
  const label = page.getByRole('region', { name: 'Štítek směsi' });
  await expect(label.getByText('Upraveno: 91,9 % účinné směsi místo 100,0 % (důvod: limit kofeinu na dávku).')).toBeVisible();
});

test('label values from the package are used and echoed', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('80');
  await page.getByRole('radio', { name: 'Extrakt – na obalu je poměr, např. 4:1' }).check();
  await page.getByLabel(/poměr extraktu/).fill('4');
  await page.getByRole('radio', { name: /^Prášek s běžným obsahem kofeinu/ }).check();
  await page.locator('summary', { hasText: 'Údaje z obalu (nepovinné)' }).click();
  await page.getByLabel(/Kofein bezvodý: obsah kofeinu v %/).fill('99,7');
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Vaše směs' }).getByText(/Použité údaje z obalu: .*extrakt 4:1.*99,7 % kofeinu/)).toBeVisible();
  await expect(page.getByText('Ženšen pravý (kořen): 28 mg na dávku, odpovídá 114 mg sušeného kořene.')).toBeVisible();
});

test('an extract without a stated ratio gives no result (spec 12.6)', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('80');
  await page.getByRole('radio', { name: 'Extrakt bez uvedeného poměru' }).check();
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Zkontrolujte prosím zadání' })).toBeVisible();
  await expect(page.getByText(/extrakt bez uvedeného poměru nelze bezpečně dávkovat/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toHaveCount(0);
});

test('a submit without a form choice gives no result', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('80');
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Zkontrolujte prosím zadání' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toHaveCount(0);
});

test('a ratio typed for the extract is dropped when switching back to the root powder (review M7)', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('80');
  await page.getByRole('radio', { name: 'Extrakt – na obalu je poměr, např. 4:1' }).check();
  await page.getByLabel(/poměr extraktu/).fill('4');
  await page.getByRole('radio', { name: /^Mletý sušený kořen/ }).check();
  await page.getByRole('radio', { name: /^Prášek s běžným obsahem kofeinu/ }).check();
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toBeVisible();
  await expect(page.getByText(/Použité údaje z obalu/)).toHaveCount(0);
  await expect(page.getByText('Ženšen pravý (kořen): 114 mg na dávku, odpovídá 114 mg sušeného kořene.')).toBeVisible();
});

test('the optional details reopen on a resubmit that flags them again (review M1)', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('80');
  await page.getByRole('radio', { name: /^Mletý sušený kořen/ }).check();
  await page.getByRole('radio', { name: /^Prášek s běžným obsahem kofeinu/ }).check();
  const details = page.locator('details.calc-overrides');
  await details.locator('summary').click();
  await page.getByLabel(/Kofein bezvodý: obsah kofeinu v %/).fill('120');
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(details).toHaveAttribute('open', '');
  await details.locator('summary').click();
  await expect(details).not.toHaveAttribute('open');
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByText(/obsah kofeinu musí být číslo od 90 do 100 %/)).toBeVisible();
  await expect(details).toHaveAttribute('open', '');
});

test('the safety page is reachable from the footer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Bezpečnost' }).click();
  await expect(page).toHaveURL(/\/bezpecnost$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bezpečnost' })).toBeVisible();
});
