import { expect, test, type Page } from '@playwright/test';

async function fillForLabel(page: Page) {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('80');
  await page.getByRole('radio', { name: /^Mletý sušený kořen/ }).check();
  // Spec 12.5: guarana in the base needs a form choice too.
  await page.getByRole('radio', { name: /^Prášek s běžným obsahem kofeinu/ }).check();
}

test('the label appears live, before submit, with the caffeine statement and the ginseng warnings', async ({ page }) => {
  await fillForLabel(page);
  const panel = page.getByRole('region', { name: 'Štítek směsi' });
  await expect(panel.getByText('obsahuje kofein – není vhodné pro děti a těhotné ženy')).toBeVisible();
  await expect(panel.getByText('Neužívejte déle než 3 měsíce v kuse.')).toBeVisible();
  await expect(panel.getByText(/^Diabetici by se měli před užitím poradit s lékařem/)).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Vytisknout štítek' })).toBeVisible();
  await expect(panel.getByText('Doporučené denní dávkování: 1 kapsle v 1 dávce, nejvýše 3× denně.')).toBeVisible();
  await expect(panel.getByText(/^Složení: matcha, červená řepa, ženšen/)).toBeVisible();
  await expect(panel).not.toContainText('B12');
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toHaveCount(0);
});

test('print media shows only the label', async ({ page }) => {
  await fillForLabel(page);
  await page.emulateMedia({ media: 'print' });
  const panel = page.getByRole('region', { name: 'Štítek směsi' });
  await expect(panel.getByText('Domácí kofeinová směs – není určeno k prodeji ani předání')).toBeVisible();
  await expect(panel.getByText('Vyrobeno dne: ________')).toBeVisible();
  await expect(page.locator('form')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeHidden();
  await expect(page.getByRole('banner')).toBeHidden();
  await expect(page.getByRole('contentinfo')).toBeHidden();
  await expect(panel.getByRole('button', { name: 'Vytisknout štítek' })).toBeHidden();
});

test.describe('at 1280×720, the sticky panel keeps the print button in view (review I1)', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('the print button lies within the panel and within the viewport', async ({ page }) => {
    await fillForLabel(page);
    const panel = page.getByRole('region', { name: 'Štítek směsi' });
    const button = panel.getByRole('button', { name: 'Vytisknout štítek' });
    await expect(button).toBeVisible();
    const panelBox = (await panel.boundingBox())!;
    const buttonBox = (await button.boundingBox())!;
    expect(buttonBox.y).toBeGreaterThanOrEqual(panelBox.y);
    expect(buttonBox.x).toBeGreaterThanOrEqual(panelBox.x);
    expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(panelBox.y + panelBox.height);
    expect(buttonBox.x + buttonBox.width).toBeLessThanOrEqual(panelBox.x + panelBox.width);
    expect(buttonBox.y).toBeGreaterThanOrEqual(0);
    expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(720);
    // The heading stays in view too; only the label itself scrolls.
    const headingBox = (await panel.getByRole('heading', { name: 'Štítek směsi' }).boundingBox())!;
    expect(headingBox.y).toBeGreaterThanOrEqual(0);
  });

  test('the printed label is one A6 page', async ({ page }) => {
    await fillForLabel(page);
    await expect(page.getByRole('region', { name: 'Štítek směsi' }).getByRole('button', { name: 'Vytisknout štítek' })).toBeVisible();
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page(?![s\w])/g)).toHaveLength(1);
    // A6 is 105 × 148 mm = 297.6 × 419.5 pt; Chromium rounds the page to whole CSS pixels.
    const box = pdf.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/);
    expect(Math.abs(Number(box![1]) - 297.6)).toBeLessThan(1);
    expect(Math.abs(Number(box![2]) - 419.5)).toBeLessThan(1);
  });
});

test('the longest label (reduction, label values, extract) still prints on one A6 page', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('40');
  await page.getByRole('radio', { name: /^Max –/ }).check();
  await page.getByRole('radio', { name: /^Citlivě/ }).check();
  await page.getByRole('radio', { name: 'Extrakt – na obalu je poměr, např. 4:1' }).check();
  await page.getByLabel(/poměr extraktu/).fill('4');
  await page.getByRole('radio', { name: 'Extrakt – na obalu je obsah kofeinu v %' }).check();
  await page.getByLabel(/Guarana.*obsah kofeinu v %/).fill('22');
  await page.locator('summary', { hasText: 'Údaje z obalu (nepovinné)' }).click();
  await page.getByLabel(/Kofein bezvodý: obsah kofeinu v %/).fill('99,7');
  await page.getByLabel(/Matcha: obsah kofeinu v %/).fill('3,3');
  const panel = page.getByRole('region', { name: 'Štítek směsi' });
  await expect(panel.getByText(/^Upraveno: /)).toBeVisible();
  await expect(panel.getByText(/^Použité údaje z obalu: /)).toBeVisible();
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page(?![s\w])/g)).toHaveLength(1);
});
