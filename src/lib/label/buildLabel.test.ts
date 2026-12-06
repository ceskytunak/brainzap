import { describe, expect, test } from 'vitest';
import { dataset as publishedDataset } from '../../data/load';
import type { Dataset } from '../../data/schema';
import { fixtureDataset } from '../calculator/__fixtures__/dataset';
import { calculate } from '../calculator/calculate';
import type { CalculatorInput, CalculatorResult } from '../calculator/types';
import { buildLabel, type LabelModel } from './buildLabel';

const baseInput: CalculatorInput = {
  weightKg: 80,
  mode: 'balanced',
  tolerance: 'normal',
  screening: [],
  baseId: 'easy',
  moduleIds: [],
  capsuleSize: '00',
  batchServings: 30,
};

function ok(input: CalculatorInput, data: Dataset = fixtureDataset): CalculatorResult {
  const outcome = calculate(input, data);
  if (outcome.kind !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(outcome)}`);
  return outcome.result;
}

function label(patch: Partial<CalculatorInput>, data: Dataset = fixtureDataset): LabelModel {
  const input = { ...baseInput, ...patch };
  return buildLabel(input, ok(input, data), data);
}

const withGinseng = (extractRatio?: number): Partial<CalculatorInput> =>
  extractRatio === undefined
    ? { baseId: 'with_ginseng', confirmedDefaults: ['panax_ginseng'] }
    : { baseId: 'with_ginseng', overrides: [{ ingredientId: 'panax_ginseng', extractRatio }] };

/** Every string anywhere in the model, so a check cannot miss a field. */
function allTexts(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(allTexts);
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(allTexts);
  return [];
}

const warningIds = (l: LabelModel) => l.warnings.map((w) => w.id);

describe('buildLabel: default fixture blend (80 kg, balanced, normal, 00)', () => {
  // By hand from the fixture: 140 mg caffeine; anhydrous 140 × 0.9 / 1015 g = 124.1 mg,
  // matcha 140 × 0.05 / 35 g = 200 mg, guarana 140 × 0.05 / 60 g = 116.7 mg; 1.115 ml of actives
  // need 2 size-00 capsules (0.855 ml each), so beetroot fills (1.71 − 1.115) × 0.55 = 327.2 mg.
  const l = label({});

  test('header without the „doplněk stravy“ designation', () => {
    expect(l.header).toBe('Domácí kofeinová směs – není určeno k prodeji ani předání');
    expect(allTexts(l).join(' ')).not.toMatch(/doplněk stravy/i);
  });

  test('caffeine statement: the caffeine warning, then the dose per serving', () => {
    expect(l.caffeineStatement.text).toBe('Obsahuje kofein (test).');
    expect(l.caffeineStatement.servingText).toBe('(kofein 140 mg v 1 dávce = 2 kapsle)');
    expect(l.caffeineStatement.caffeineMgPerServing).toBeCloseTo(140, 9);
    expect(l.caffeineStatement.capsulesPerServing).toBe(2);
  });

  test('composition in descending order of mass, then the capsule shell', () => {
    expect(l.composition.ingredientIds).toEqual(['beetroot', 'matcha', 'caffeine_anhydrous', 'guarana']);
    expect(l.composition.text).toBe('Složení: červená řepa, matcha, kofein bezvodý, guarana, tobolka');
  });

  test('per-serving rows in the same order, with the caffeine total', () => {
    expect(l.perServing.rows.map((r) => r.ingredientId)).toEqual(['beetroot', 'matcha', 'caffeine_anhydrous', 'guarana']);
    expect(l.perServing.rows.map((r) => r.text)).toEqual([
      'červená řepa – 327,2 mg',
      'matcha – 200 mg',
      'kofein bezvodý – 124,1 mg',
      'guarana – 116,7 mg',
    ]);
    expect(l.perServing.rows[0]!.name).toBe('Červená řepa');
    expect(l.perServing.rows.every((r) => r.rootEquivalentMg === undefined && r.extractRatio === undefined)).toBe(true);
    expect(l.perServing.caffeineMg).toBeCloseTo(140, 9);
    expect(l.perServing.caffeineText).toBe('kofein celkem (ze všech složek) – 140 mg');
  });

  test('dosage: the most servings a day and the capsules', () => {
    expect(l.dosage).toMatchObject({ servingsPerDay: 2, capsulesPerServing: 2, capsulesPerDay: 4 });
    expect(l.dosage.text).toBe('Doporučené denní dávkování: 2 kapsle v 1 dávce, nejvýše 2× denně, tj. nejvýše 4 kapsle za den.');
  });

  test('no label values without overrides', () => expect(l.labelValues).toBeNull());

  test('warnings in order; the caffeine warning is the statement, not repeated', () => {
    expect(l.warnings).toEqual([
      { id: 'dose_not_exceed', text: 'Nepřekračujte dávku (test).' },
      { id: 'keep_from_children', text: 'Mimo dosah dětí (test).' },
    ]);
  });

  test('write-in lines', () => expect(l.writeIns).toEqual(['Vyrobeno dne', 'Spotřebujte do']));
});

describe('buildLabel: ginseng', () => {
  test('the extract line states the dried-root equivalent', () => {
    const l = label(withGinseng(4));
    const row = l.perServing.rows.find((r) => r.ingredientId === 'panax_ginseng')!;
    expect(row.text).toBe('ženšen, extrakt 4:1 – 100 mg, odpovídá 400 mg sušeného kořene');
    expect(row).toMatchObject({ mg: 100, rootEquivalentMg: 400, extractRatio: 4 });
  });

  test('the plain root powder is an ordinary row with its raw numbers', () => {
    const row = label(withGinseng()).perServing.rows.find((r) => r.ingredientId === 'panax_ginseng')!;
    expect(row).toMatchObject({ text: 'ženšen – 400 mg', mg: 400, rootEquivalentMg: 400, extractRatio: 1 });
  });

  test('label values are echoed with the accuracy sentence', () => {
    const l = label(withGinseng(4));
    expect(l.labelValues?.values).toEqual([{ ingredientId: 'panax_ginseng', extractRatio: 4 }]);
    expect(l.labelValues?.text).toBe('Použité údaje z obalu: Ženšen extrakt 4:1. Výsledek je přesný jen tak, jak přesný je údaj na obalu.');
  });

  test('ginseng warnings appear only for a base with ginseng', () => {
    expect(warningIds(label(withGinseng()))).toContain('ginseng_duration');
    expect(warningIds(label(withGinseng(4)))).toContain('ginseng_duration');
    expect(warningIds(label({}))).not.toContain('ginseng_duration');
    expect(warningIds(label({ moduleIds: ['b_vitamins'] }))).not.toContain('ginseng_duration');
  });
});

describe('buildLabel: warning scopes', () => {
  /** The fixture with a module warning, to check that module scopes follow the blend too. */
  const withModuleWarning = structuredClone(fixtureDataset);
  withModuleWarning.warnings.push({ ...withModuleWarning.warnings[0]!, id: 'b6_note', scope: { module: 'b_vitamins' }, text: { cs: 'B6 (test).' }, order: 2.5 });

  const blends: Partial<CalculatorInput>[] = [
    {},
    { moduleIds: ['b_vitamins'] },
    { mode: 'light', moduleIds: ['b_vitamins', 'bacopa'] },
    withGinseng(),
    { ...withGinseng(7), tolerance: 'low', capsuleSize: '0' },
  ];

  test.each(blends)('every general and storage warning, and the caffeine statement, are always present: %j', (patch) => {
    const l = label(patch, withModuleWarning);
    const always = withModuleWarning.warnings.filter((w) => w.scope === 'general' || w.scope === 'storage').map((w) => w.id);
    expect(always.length).toBeGreaterThan(0);
    for (const id of always) expect(warningIds(l)).toContain(id);
    expect(l.caffeineStatement.text).toBe('Obsahuje kofein (test).');
  });

  test('a module warning appears only with that module, in order', () => {
    expect(warningIds(label({ moduleIds: ['b_vitamins'] }, withModuleWarning))).toEqual(['dose_not_exceed', 'b6_note', 'keep_from_children']);
    expect(warningIds(label({ moduleIds: ['bacopa'] }, withModuleWarning))).not.toContain('b6_note');
    expect(warningIds(label({}, withModuleWarning))).not.toContain('b6_note');
  });
});

describe('buildLabel: the published dataset', () => {
  const published = (patch: Partial<CalculatorInput>) => {
    const confirmedDefaults = publishedDataset.ingredients.filter((i) => i.formChoiceRequired === true).map((i) => i.id);
    return label({ baseId: publishedDataset.bases[0]!.id, confirmedDefaults, ...patch }, publishedDataset);
  };

  test('every published warning is printed for the default blend', () => {
    const l = published({});
    const printed = [l.caffeineStatement.text, ...l.warnings.map((w) => w.text)];
    for (const w of publishedDataset.warnings) expect(printed).toContain(w.text.cs);
    expect(l.caffeineStatement.text).toBe('obsahuje kofein – není vhodné pro děti a těhotné ženy');
  });
});

describe('buildLabel: no health claims', () => {
  const DENYLIST = ['soustředění', 'energie', 'výkon', 'únav', 'paměť'];
  const labels: [string, LabelModel][] = [
    ['fixture default', label({})],
    ['fixture with ginseng extract and modules', label({ ...withGinseng(4), moduleIds: ['b_vitamins', 'bacopa'], mode: 'light' })],
    [
      'published default',
      label(
        { confirmedDefaults: publishedDataset.ingredients.filter((i) => i.formChoiceRequired === true).map((i) => i.id) },
        publishedDataset,
      ),
    ],
  ];

  test.each(labels)('%s', (_, l) => {
    const texts = allTexts(l);
    expect(texts.length).toBeGreaterThan(10);
    for (const text of texts) {
      for (const word of DENYLIST) expect(text.toLocaleLowerCase('cs-CZ'), text).not.toContain(word);
    }
  });
});
