import { describe, expect, test } from 'vitest';
import { dataset as publishedDataset } from '../../data/load';
import type { Dataset } from '../../data/schema';
import { fixtureDataset } from '../calculator/__fixtures__/dataset';
import { calculate } from '../calculator/calculate';
import type { CalculatorInput, CalculatorResult } from '../calculator/types';
import { buildLabel, type LabelModel } from './buildLabel';

const baseInput: CalculatorInput = {
  weightKg: 80,
  mode: 'light',
  tolerance: 'normal',
  screening: [],
  baseId: 'strong',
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
    ? { baseId: 'easy', confirmedDefaults: ['panax_ginseng'] }
    : { baseId: 'easy', overrides: [{ ingredientId: 'panax_ginseng', extractRatio }] };

/** Every string anywhere in the model, so a check cannot miss a field. */
function allTexts(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(allTexts);
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(allTexts);
  return [];
}

const warningIds = (l: LabelModel) => l.warnings.map((w) => w.id);

describe('buildLabel: fixture `strong` blend (80 kg, light, normal, 00)', () => {
  // By hand from the fixture: s = 600 / 400 = 1.5, light fills half the capsule: anhydrous
  // 100 × 1.5 × 0.5 = 75 mg, matcha 225 mg, beetroot 300 mg. Caffeine 75 × 1.015 + 225 × 0.0518
  // = 87.78 mg; 400 / 87.78 = 4.6, so the ceiling of 3 servings applies.
  const l = label({});

  test('header without the „doplněk stravy“ designation', () => {
    expect(l.header).toBe('Domácí kofeinová směs – není určeno k prodeji ani předání');
    expect(allTexts(l).join(' ')).not.toMatch(/doplněk stravy/i);
  });

  test('caffeine statement: the caffeine warning, then the dose per serving', () => {
    expect(l.caffeineStatement.text).toBe('Obsahuje kofein (test).');
    expect(l.caffeineStatement.servingText).toBe('(kofein nejvýše 87,8 mg v 1 dávce = 1 kapsle)');
    expect(l.caffeineStatement.caffeineMgPerServing).toBeCloseTo(87.78, 9);
    expect(l.caffeineStatement.capsulesPerServing).toBe(1);
  });

  test('composition in descending order of mass, then the capsule shell', () => {
    expect(l.composition.ingredientIds).toEqual(['beetroot', 'matcha', 'caffeine_anhydrous']);
    expect(l.composition.text).toBe('Složení: červená řepa, matcha, kofein bezvodý, tobolka');
  });

  test('per-serving rows in the same order, with the caffeine total', () => {
    expect(l.perServing.rows.map((r) => r.ingredientId)).toEqual(['beetroot', 'matcha', 'caffeine_anhydrous']);
    expect(l.perServing.rows.map((r) => r.text)).toEqual([
      'červená řepa – 300 mg',
      'matcha – 225 mg',
      'kofein bezvodý – 75 mg',
    ]);
    expect(l.perServing.rows[0]!.name).toBe('Červená řepa');
    expect(l.perServing.rows.every((r) => r.rootEquivalentMg === undefined && r.extractRatio === undefined)).toBe(true);
    expect(l.perServing.caffeineMg).toBeCloseTo(87.78, 9);
    expect(l.perServing.caffeineText).toBe('kofein celkem (ze všech složek) – nejvýše 87,8 mg');
  });

  test('dosage: the most servings a day and the capsules', () => {
    expect(l.dosage).toMatchObject({ servingsPerDay: 3, capsulesPerServing: 1, capsulesPerDay: 3 });
    expect(l.dosage.text).toBe('Doporučené denní dávkování: 1 kapsle v 1 dávce, nejvýše 3× denně.');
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
  // Light mode, spec 14.4: ginseng 70.978 mg dried root; a 4:1 extract weighs 70.978 / 4 = 17.744 mg.
  test('the extract line states the dried-root equivalent', () => {
    const l = label(withGinseng(4));
    const row = l.perServing.rows.find((r) => r.ingredientId === 'panax_ginseng')!;
    expect(row.text).toBe('ženšen, extrakt 4:1 – 17,7 mg, odpovídá 71 mg sušeného kořene');
    expect(row).toMatchObject({ extractRatio: 4 });
    expect(row.mg).toBeCloseTo(17.744, 3);
    expect(row.rootEquivalentMg).toBeCloseTo(70.978, 3);
  });

  test('the plain root powder is an ordinary row with its raw numbers', () => {
    const row = label(withGinseng()).perServing.rows.find((r) => r.ingredientId === 'panax_ginseng')!;
    expect(row).toMatchObject({ text: 'ženšen – 71 mg', extractRatio: 1 });
    expect(row.mg).toBeCloseTo(70.978, 3);
    expect(row.rootEquivalentMg).toBe(row.mg);
  });

  test('every recipe entry above 0 mg is a row, the vitamins included', () => {
    const ids = label(withGinseng()).perServing.rows.map((r) => r.ingredientId);
    expect(ids).toEqual(['beetroot', 'matcha', 'panax_ginseng', 'guarana', 'caffeine_anhydrous', 'nicotinamide', 'vitamin_b6']);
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
  });
});

describe('buildLabel: an automatically reduced blend (spec 14.3)', () => {
  test('no reduction line for a full mode fraction', () => expect(label({}).reduction).toBeNull());

  test('caffeine cap: the same „Upraveno…“ line as the result, without the mode suggestion', () => {
    // Fixture `strong`, 40 kg low, light: f = 84 / 175.56 = 0.47847 → 47,8 % instead of 50,0 %.
    const l = label({ weightKg: 40, tolerance: 'low' });
    expect(l.reduction?.text).toBe('Upraveno: 47,8 % účinné směsi místo 50,0 % (důvod: limit kofeinu na dávku).');
    expect(l.reduction?.activeFraction).toBeCloseTo(0.4784689, 7);
    expect(l.reduction?.requestedFraction).toBe(0.5);
    expect(allTexts(l).join(' ')).not.toMatch(/Doporučujeme režim/);
  });

  test('a fraction just below the mode is never shown as the mode itself (review M1)', () => {
    // Easy base, balanced, low tolerance, 43.5 kg: cap 3 × 0.7 × 43.5 = 91.35 mg, f = 91.35 / 114.2233 = 0.79975.
    // Rounded to nearest that is „80,0 % místo 80,0 %“; floored it is 79,9 %.
    const l = label({ ...withGinseng(), mode: 'balanced', tolerance: 'low', weightKg: 43.5 });
    expect(l.reduction?.activeFraction).toBeCloseTo(0.79975, 5);
    expect(l.reduction?.text).toBe('Upraveno: 79,9 % účinné směsi místo 80,0 % (důvod: limit kofeinu na dávku).');
  });

  test('a reduced fraction that still floors to the mode reads „těsně pod“ (review M1)', () => {
    const input = { ...baseInput, ...withGinseng(), mode: 'balanced' as const };
    const result = { ...ok(input), requestedFraction: 0.8, activeFraction: 0.8, reductionReasons: ['caffeine_cap' as const] };
    expect(buildLabel(input, result, fixtureDataset).reduction?.text).toBe(
      'Upraveno: těsně pod 80,0 % účinné směsi místo 80,0 % (důvod: limit kofeinu na dávku).',
    );
  });

  test('capsule fill: the reason is the capsule volume', () => {
    // Spec 14.3 example: caffeine 95 %, max, 80 kg normal → f = 600 / 606.475 = 0.98932.
    const l = label({ ...withGinseng(), mode: 'max', overrides: [{ ingredientId: 'caffeine_anhydrous', caffeinePercent: 95 }] });
    expect(l.reduction?.text).toBe('Upraveno: 98,9 % účinné směsi místo 100,0 % (důvod: objem kapsle).');
  });
});

describe('buildLabel: warning scopes', () => {
  // Modules are not offered in v3 (spec 14.5), so module-scoped warnings are not exercised here.
  const blends: Partial<CalculatorInput>[] = [
    {},
    { mode: 'balanced' },
    withGinseng(),
    { ...withGinseng(7), tolerance: 'low', weightKg: 40 },
  ];

  test.each(blends)('every general and storage warning, and the caffeine statement, are always present: %j', (patch) => {
    const l = label(patch);
    const always = fixtureDataset.warnings.filter((w) => w.scope === 'general' || w.scope === 'storage').map((w) => w.id);
    expect(always.length).toBeGreaterThan(0);
    for (const id of always) expect(warningIds(l)).toContain(id);
    expect(l.caffeineStatement.text).toBe('Obsahuje kofein (test).');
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
    ['fixture with ginseng extract', label({ ...withGinseng(4), mode: 'max' })],
    [
      'published default',
      label(
        {
          baseId: publishedDataset.bases[0]!.id,
          confirmedDefaults: publishedDataset.ingredients.filter((i) => i.formChoiceRequired === true).map((i) => i.id),
        },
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
