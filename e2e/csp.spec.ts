import { readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
// @ts-expect-error plain Node module without type declarations
import { collectHashes } from '../scripts/csp-hashes.mjs';

const dist = resolve('dist');
const types: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
};

function policy(withHashes: boolean): string {
  const h = collectHashes(dist) as { script: string[]; style: string[] };
  const s = withHashes ? ` ${h.script.join(' ')}` : '';
  const c = withHashes ? ` ${h.style.join(' ')}` : '';
  return `default-src 'self'; script-src 'self'${s}; style-src 'self'${c}; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`;
}

test('the island hydrates under a strict CSP with no violations', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (m.text().includes('Content Security Policy')) violations.push(m.text());
  });
  page.on('pageerror', (e) => {
    if (e.message.includes('Content Security Policy')) violations.push(e.message);
  });

  const csp = policy(process.env.CSP_OMIT_HASHES !== '1');
  await page.route('http://localhost:4321/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = extname(path) ? path : join(path, 'index.html');
    try {
      const body = readFileSync(join(dist, file));
      return route.fulfill({
        body,
        contentType: types[extname(file)] ?? 'application/octet-stream',
        headers: { 'content-security-policy': csp },
      });
    } catch {
      return route.fulfill({ status: 404, body: 'not found' });
    }
  });

  await page.goto('/michacka');
  await page.getByRole('button', { name: 'Rozumím a chci pokračovat' }).click();
  await expect(page.getByLabel('Hmotnost (kg)')).toBeVisible();
  expect(violations).toEqual([]);
});
