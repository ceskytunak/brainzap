import type { Dataset, Source } from '../../../data/schema';

/**
 * Test-only dataset. The numbers are plausible but deliberately NOT the
 * published ones: tests must not change when the real data is re-researched.
 */
const fixtureSource: Source = {
  title: 'Test fixture',
  url: 'https://example.org/fixture',
  publisher: 'other',
  accessed: '2026-12-06',
};
const approved = () => ({ status: 'approved' as const, sources: [{ ...fixtureSource }] });

export const fixtureDataset: Dataset = {
  ingredients: [
    { id: 'caffeine_anhydrous', name: { cs: 'Kofein bezvodý' }, role: 'caffeine_source', caffeineMgPerG: { min: 985, max: 1015 }, caffeineOverridePercent: { min: 90, max: 100 }, bulkDensityGPerMl: 0.4, ...approved() },
    { id: 'matcha', name: { cs: 'Matcha' }, role: 'caffeine_source', caffeineMgPerG: { min: 20, max: 35 }, bulkDensityGPerMl: 0.35, ...approved() },
    { id: 'guarana', name: { cs: 'Guarana' }, role: 'caffeine_source', caffeineMgPerG: { min: 25, max: 60 }, caffeineOverridePercent: { min: 1, max: 50 }, bulkDensityGPerMl: 0.5, ...approved() },
    { id: 'beetroot', name: { cs: 'Červená řepa' }, role: 'filler', bulkDensityGPerMl: 0.55, ...approved() },
    { id: 'vitamin_b6', name: { cs: 'Vitamin B6' }, role: 'module_active', bulkDensityGPerMl: 0.6, ...approved() },
    { id: 'panax_ginseng', name: { cs: 'Ženšen' }, role: 'module_active', extractRatioOverride: { min: 1, max: 7 }, formChoiceRequired: true, bulkDensityGPerMl: 0.45, ...approved() },
    { id: 'bacopa', name: { cs: 'Bakopa' }, role: 'module_active', bulkDensityGPerMl: 0.5, ...approved() },
  ],
  bases: [
    {
      id: 'easy',
      name: { cs: 'Easy' },
      filler: 'beetroot',
      caffeineShare: [
        { ingredient: 'caffeine_anhydrous', share: 0.9 },
        { ingredient: 'matcha', share: 0.05 },
        { ingredient: 'guarana', share: 0.05 },
      ],
      ...approved(),
    },
    {
      id: 'with_ginseng',
      name: { cs: 'Se ženšenem' },
      filler: 'beetroot',
      caffeineShare: [{ ingredient: 'caffeine_anhydrous', share: 1 }],
      fixedActives: [{ ingredient: 'panax_ginseng', mgPerServing: 400, ulMgPerDay: 2000 }],
      ...approved(),
    },
  ],
  modules: [
    { id: 'b_vitamins', name: { cs: 'B-vitaminy' }, ingredients: [{ ingredient: 'vitamin_b6', mgPerServing: 1.4, ulMgPerDay: 12 }], contraindications: [], ...approved() },
    { id: 'bacopa', name: { cs: 'Bakopa' }, ingredients: [{ ingredient: 'bacopa', mgPerServing: 500 }], contraindications: ['medication'], ...approved() },
  ],
  capsules: [
    { id: '0', volumeMl: 0.68, ...approved() },
    { id: '00', volumeMl: 0.95, ...approved() },
  ],
  warnings: [
    { id: 'caffeine_statement', scope: 'caffeine', kind: 'regulatory', text: { cs: 'Obsahuje kofein (test).' }, order: 1, ...approved() },
    { id: 'dose_not_exceed', scope: 'general', kind: 'implementing', text: { cs: 'Nepřekračujte dávku (test).' }, order: 2, ...approved() },
    { id: 'keep_from_children', scope: 'storage', kind: 'implementing', text: { cs: 'Mimo dosah dětí (test).' }, order: 3, ...approved() },
    { id: 'ginseng_duration', scope: { ingredient: 'panax_ginseng' }, kind: 'monograph', text: { cs: 'Nejvýše 3 měsíce (test).' }, order: 4, ...approved() },
  ],
};
