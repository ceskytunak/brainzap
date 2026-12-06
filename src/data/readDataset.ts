import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_FILE_NAMES, parseDatasetFiles, type RawFiles } from './parseDatasetFiles';
import type { Dataset } from './schema';

/** Node-side only (build integration, tests). Pages use ./load instead. */
export function readDatasetFromDir(dir: string): Dataset {
  const present = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
  const expected = DATA_FILE_NAMES.map((n) => `${n}.yaml`);
  const missing = expected.filter((f) => !present.includes(f));
  const unexpected = present.filter((f) => !expected.includes(f));
  if (missing.length > 0 || unexpected.length > 0) {
    throw new Error(
      `src/data must hold exactly ${expected.join(', ')}. Missing: ${missing.join(', ') || 'none'}. Unexpected: ${unexpected.join(', ') || 'none'}.`,
    );
  }
  const files: RawFiles = {};
  for (const name of DATA_FILE_NAMES) files[name] = readFileSync(join(dir, `${name}.yaml`), 'utf8');
  return parseDatasetFiles(files);
}
