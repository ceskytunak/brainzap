import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { collectHashes } from '../scripts/csp-hashes.mjs';

const dist = resolve('dist');
const types: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
};

/** URL paths of every built HTML page, derived from dist. */
function pagePaths(dir = dist): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.isDirectory()) return pagePaths(full);
    if (!e.name.endsWith('.html')) return [];
    const rel = full.slice(dist.length).replace(/\\/g, '/').replace(/index\.html$/, '').replace(/\/$/, '');
    return [rel === '' ? '/' : rel];
  });
}

/** The planned production policy, with hashes computed from the built dist. */
function policy(): string {
  const h = collectHashes(dist);
  return [
    "default-src 'none'",
    `script-src 'self' ${h.script.join(' ')}`,
    `style-src 'self' ${h.style.join(' ')}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "manifest-src 'self'",
  ].join('; ');
}

test.beforeEach(async ({ page, baseURL }) => {
  const csp = policy();
  const origin = new URL(baseURL ?? 'http://localhost:4322').origin;
  await page.addInitScript(() => {
    const w = window as unknown as { __v: string[] };
    w.__v = [];
    document.addEventListener('securitypolicyviolation', (e) => w.__v.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.route(`${origin}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = extname(path) ? path : join(path, 'index.html');
    try {
      return route.fulfill({
        body: readFileSync(join(dist, file)),
        contentType: types[extname(file)] ?? 'application/octet-stream',
        headers: { 'content-security-policy': csp },
      });
    } catch {
      return route.fulfill({ status: 404, body: 'not found' });
    }
  });
});

type Page = import('@playwright/test').Page;

/**
 * Positive control: an injected inline script must be blocked. This proves the
 * policy is really in force. The canary's own violation is removed from the
 * returned list, so what remains is the page's own violations.
 */
async function violations(page: Page): Promise<string[]> {
  const before = await page.evaluate(() => (window as unknown as { __v: string[] }).__v.length);
  await page.evaluate(() => {
    const s = document.createElement('script');
    s.textContent = 'window.__ran = 1';
    document.head.append(s);
  });
  const { ran, all } = await page.evaluate(() => ({
    ran: (window as unknown as { __ran?: number }).__ran,
    all: (window as unknown as { __v: string[] }).__v,
  }));
  expect(ran, 'inline canary script must not run').toBeUndefined();
  const canary = all.slice(before);
  expect(canary.some((v) => v.startsWith('script-src')), 'canary must raise a script-src violation').toBe(true);
  return all.slice(0, before);
}

test('a full calculation works under the production CSP with no violations', async ({ page }) => {
  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await page.getByLabel('Hmotnost (kg)').fill('70');
  await page.getByRole('radio', { name: /^Mletý sušený kořen/ }).check();
  await page.getByRole('radio', { name: /^Prášek s běžným obsahem kofeinu/ }).check();
  await page.getByRole('button', { name: 'Spočítat směs' }).click();
  await expect(page.getByRole('heading', { name: 'Vaše směs' })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('every built page loads without CSP violations', async ({ page }) => {
  const paths = pagePaths();
  expect(paths.length).toBeGreaterThan(1);
  for (const path of paths) {
    await page.goto(path);
    await page.waitForLoadState('load');
    expect(await violations(page), path).toEqual([]);
  }
});
