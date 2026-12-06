// Computes CSP source hashes for every inline <script> and <style> in dist/.
// Usage: node scripts/csp-hashes.mjs [--check firebase.json]
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** 'sha256-<base64>' of the exact text, as browsers compute it. */
export function hashOf(text) {
  return `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;
}

/** Inline script and style bodies of one HTML document (script tags with src are skipped). */
export function extractInline(html) {
  const scripts = [];
  const styles = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/(?:^|\s)src\s*=/i.test(m[1]) && m[2] !== '') scripts.push(m[2]);
  }
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    if (m[1] !== '') styles.push(m[1]);
  }
  return { scripts, styles };
}

/** Inline attribute code (style=, on*=, javascript:) that hashes cannot cover. Returns the matches. */
export function findInlineAttributes(html) {
  const found = [];
  for (const tag of html.matchAll(/<[a-zA-Z][^>]*>/g)) {
    const m = tag[0].match(/\sstyle\s*=|\son[a-z]+\s*=|javascript:/i);
    if (m) found.push(`${m[0].trim()} in ${tag[0].slice(0, 80)}`);
  }
  return found;
}

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? htmlFiles(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
  );
}

/** Sorted, de-duplicated hash lists over every HTML file under distDir. */
export function collectHashes(distDir) {
  const scripts = new Set();
  const styles = new Set();
  for (const file of htmlFiles(distDir)) {
    const found = extractInline(readFileSync(file, 'utf8'));
    found.scripts.forEach((s) => scripts.add(hashOf(s)));
    found.styles.forEach((s) => styles.add(hashOf(s)));
  }
  return { script: [...scripts].sort(), style: [...styles].sort() };
}

function findCspValues(node, out = []) {
  if (Array.isArray(node)) node.forEach((n) => findCspValues(n, out));
  else if (node && typeof node === 'object') {
    if (typeof node.key === 'string' && node.key.toLowerCase() === 'content-security-policy' && typeof node.value === 'string') {
      out.push(node.value);
    }
    Object.values(node).forEach((n) => findCspValues(n, out));
  }
  return out;
}

function directive(policy, name) {
  const part = policy.split(';').map((p) => p.trim()).find((p) => p.split(/\s+/)[0] === name);
  return part ? part.split(/\s+/).slice(1) : [];
}

function main() {
  const dist = resolve(fileURLToPath(new URL('..', import.meta.url)), 'dist');
  if (!existsSync(dist)) {
    console.error('dist/ not found; run `npm run build` first.');
    process.exit(1);
  }
  const hashes = collectHashes(dist);
  let failed = false;
  for (const file of htmlFiles(dist)) {
    for (const hit of findInlineAttributes(readFileSync(file, 'utf8'))) {
      console.error(`${file}: inline attribute code is not allowed under the CSP: ${hit}`);
      failed = true;
    }
  }
  const scriptSrc = `script-src 'self' ${hashes.script.join(' ')}`;
  const styleSrc = `style-src 'self' ${hashes.style.join(' ')}`;
  console.log(scriptSrc);
  console.log(styleSrc);

  const i = process.argv.indexOf('--check');
  if (i === -1) {
    if (failed) process.exit(1);
    return;
  }
  const file = process.argv[i + 1];
  if (!existsSync(file)) {
    console.error(`${file} not found; the hosting config arrives with the infra plan`);
    process.exit(2);
  }
  const values = findCspValues(JSON.parse(readFileSync(file, 'utf8')));
  if (values.length === 0) {
    console.error(`${file}: no Content-Security-Policy header found.`);
    process.exit(1);
  }
  for (const policy of values) {
    if (policy.includes('unsafe-inline')) {
      console.error(`${file}: CSP contains 'unsafe-inline'.`);
      failed = true;
    }
    for (const [name, list] of [['script-src', hashes.script], ['style-src', hashes.style]]) {
      const present = directive(policy, name);
      const missing = list.filter((h) => !present.includes(h));
      if (missing.length > 0) {
        console.error(`${file}: ${name} is missing ${missing.join(' ')}`);
        failed = true;
      }
      const stale = present.filter((h) => h.startsWith("'sha256-") && !list.includes(h));
      if (stale.length > 0) console.warn(`${file}: warning: ${name} has stale hashes ${stale.join(' ')}`);
    }
  }
  if (failed) {
    console.error('Paste these directive values into the CSP header:');
    console.error(scriptSrc);
    console.error(styleSrc);
    process.exit(1);
  }
  console.log(`${file}: CSP hashes are up to date.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
