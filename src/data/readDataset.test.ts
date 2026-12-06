import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { requireApprovedFromEnv } from './gate';
import { readDatasetFromDir } from './readDataset';
import { assertNoDrafts, listDrafts } from './schema';

const realDir = fileURLToPath(new URL('.', import.meta.url));
const YAML_NAMES = ['ingredients', 'bases', 'modules', 'capsules', 'warnings'];

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'brainzap-data-'));
  for (const n of YAML_NAMES) cpSync(join(realDir, `${n}.yaml`), join(dir, `${n}.yaml`));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('requireApprovedFromEnv', () => {
  test.each([
    [undefined, false],
    ['', false],
    ['0', false],
    ['1', true],
  ])('%j -> %j', (value, expected) => expect(requireApprovedFromEnv(value)).toBe(expected));

  test.each(['true', 'yes'])('%j throws', (value) =>
    expect(() => requireApprovedFromEnv(value)).toThrow(`Invalid BRAINZAP_REQUIRE_APPROVED="${value}"; use 1 or 0`),
  );
});

describe('readDatasetFromDir', () => {
  test('the real data passes', () => {
    expect(readDatasetFromDir(realDir).bases.length).toBeGreaterThan(0);
  });

  test('a missing file throws', () => {
    rmSync(join(dir, 'modules.yaml'));
    expect(() => readDatasetFromDir(dir)).toThrow(/Missing: modules\.yaml/);
  });

  test('an extra file throws', () => {
    writeFileSync(join(dir, 'sources.yaml'), '[]');
    expect(() => readDatasetFromDir(dir)).toThrow(/Unexpected: sources\.yaml/);
  });

  test('a .yml next to the .yaml throws', () => {
    writeFileSync(join(dir, 'capsules.yml'), '[]');
    expect(() => readDatasetFromDir(dir)).toThrow(/Unexpected: capsules\.yml/);
  });

  test('an empty file throws', () => {
    writeFileSync(join(dir, 'modules.yaml'), '# nothing\n');
    expect(() => readDatasetFromDir(dir)).toThrow('src/data/modules.yaml is empty; write [] for an empty list');
  });

  test('a duplicate key throws with the file name', () => {
    writeFileSync(join(dir, 'bases.yaml'), '- id: a\n  id: b\n');
    expect(() => readDatasetFromDir(dir)).toThrow(/^src\/data\/bases\.yaml: /);
  });

  test('the draft seed is refused for production', () => {
    expect(() => assertNoDrafts(readDatasetFromDir(realDir))).toThrow('Production build refused');
  });

  test('the real data has label warnings, and the gate lists them as drafts', () => {
    const data = readDatasetFromDir(realDir);
    expect(data.warnings.length).toBeGreaterThan(0);
    expect(listDrafts(data)).toEqual(expect.arrayContaining(data.warnings.map((w) => `warning:${w.id}`)));
  });

  test('a missing warnings file throws', () => {
    rmSync(join(dir, 'warnings.yaml'));
    expect(() => readDatasetFromDir(dir)).toThrow(/Missing: warnings\.yaml/);
  });
});
