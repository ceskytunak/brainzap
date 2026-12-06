import { parse } from 'yaml';
import { assertNoDrafts, listDrafts, parseDataset, type Dataset } from './schema';

/*
 * Build-time only. Pages import `dataset` from here and pass it to the
 * calculator island as a prop, so neither `yaml` nor this file ships to the
 * browser.
 */
const files = import.meta.glob<string>('./*.yaml', { query: '?raw', import: 'default', eager: true });

function read(name: string): unknown {
  const raw = files[`./${name}.yaml`];
  if (raw === undefined) throw new Error(`Missing src/data/${name}.yaml`);
  return parse(raw);
}

export const dataset: Dataset = parseDataset({
  ingredients: read('ingredients'),
  bases: read('bases'),
  modules: read('modules'),
  capsules: read('capsules'),
});

/** Set by the production deploy workflow. Preview and dev builds may contain drafts. */
if (process.env.BRAINZAP_REQUIRE_APPROVED === '1') assertNoDrafts(dataset);

export const hasDrafts: boolean = listDrafts(dataset).length > 0;
