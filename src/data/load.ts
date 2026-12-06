import { parseDatasetFiles } from './parseDatasetFiles';
import { listDrafts, type Dataset } from './schema';

/*
 * Pages import `dataset` from here and pass it to the calculator island as a
 * prop. No node:fs in this import graph. The production draft gate lives in
 * src/integrations/draftGate.ts, so it runs on every build, not only when a
 * page happens to import this file.
 */
const globbed = import.meta.glob<string>('./*.yaml', { query: '?raw', import: 'default', eager: true });

const files = Object.fromEntries(
  Object.entries(globbed).map(([path, raw]) => [path.replace(/^\.\//, '').replace(/\.yaml$/, ''), raw]),
);

export const dataset: Dataset = parseDatasetFiles(files);

export const hasDrafts: boolean = listDrafts(dataset).length > 0;
