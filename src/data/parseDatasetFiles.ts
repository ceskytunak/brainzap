import { parse } from 'yaml';
import { parseDataset, type Dataset } from './schema';

/** The data files, by name. Shared by the fs reader and the Vite glob loader; no I/O in here. */
export const DATA_FILE_NAMES = ['ingredients', 'bases', 'modules', 'capsules', 'warnings'] as const;

/** Raw YAML text by file name (without extension). */
export type RawFiles = Record<string, string | undefined>;

function parseFile(name: string, raw: string | undefined): unknown {
  if (raw === undefined) throw new Error(`Missing src/data/${name}.yaml`);
  let value: unknown;
  try {
    value = parse(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`src/data/${name}.yaml: ${message}`, { cause: error });
  }
  if (value === null || value === undefined) {
    throw new Error(`src/data/${name}.yaml is empty; write [] for an empty list`);
  }
  return value;
}

export function parseDatasetFiles(files: RawFiles): Dataset {
  return parseDataset({
    ingredients: parseFile('ingredients', files.ingredients),
    bases: parseFile('bases', files.bases),
    modules: parseFile('modules', files.modules),
    capsules: parseFile('capsules', files.capsules),
    warnings: parseFile('warnings', files.warnings),
  });
}
