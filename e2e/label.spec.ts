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
