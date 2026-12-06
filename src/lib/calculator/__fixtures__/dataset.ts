import type { Dataset, Source } from '../../../data/schema';

/**
 * Test-only dataset. The default base `easy` is the spec 14 recipe with the spec 14.4 content
 * ranges and ULs, so calculate.test.ts can pin the spec 14.4 table. Everything else (the second
 * base, the 0 capsule, the modules) is deliberately NOT the published data: those tests must not
 * change when the real data is re-researched.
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
    { id: 'caffeine_anhydrous', name: { cs: 'Kofein bezvodý' }, role: 'caffeine_source', caffeineMgPerG: { min: 985, max: 1015 }, caffeineOverridePercent: { min: 90, max: 100 }, bulkDensityGPerMl: 0.29, ...approved() },
    { id: 'matcha', name: { cs: 'Matcha' }, role: 'caffeine_source', caffeineMgPerG: { min: 13.27, max: 51.8 }, caffeineOverridePercent: { min: 0.5, max: 6 }, bulkDensityGPerMl: 0.3, ...approved() },
    { id: 'guarana', name: { cs: 'Guarana' }, role: 'caffeine_source', caffeineMgPerG: { min: 11, max: 60 }, caffeineOverridePercent: { min: 1, max: 50 }, bulkDensityGPerMl: 0.5, ...approved() },
    { id: 'beetroot', name: { cs: 'Červená řepa' }, role: 'filler', bulkDensityGPerMl: 0.5, ...approved() },
    { id: 'panax_ginseng', name: { cs: 'Ženšen' }, role: 'module_active', extractRatioOverride: { min: 1, max: 7 }, formChoiceRequired: true, bulkDensityGPerMl: 0.45, ...approved() },
    { id: 'nicotinamide', name: { cs: 'Nikotinamid' }, role: 'module_active', ...approved() },
    { id: 'vitamin_b6', name: { cs: 'Vitamin B6' }, role: 'module_active', ...approved() },
    { id: 'vitamin_b12', name: { cs: 'Vitamin B12' }, role: 'module_active', ...approved() },
    { id: 'l_theanine', name: { cs: 'L-theanin' }, role: 'module_active', ...approved() },
    { id: 'bacopa', name: { cs: 'Bakopa' }, role: 'module_active', bulkDensityGPerMl: 0.45, ...approved() },
  ],
  bases: [
    {
      id: 'easy',
      name: { cs: 'Easy' },
      filler: 'beetroot',
      // Spec 14.2: the owner's reference amounts per serving, in each ingredient's default form.
      recipe: [
        { ingredient: 'matcha', mg: 220 },
        { ingredient: 'panax_ginseng', mg: 150, ulMgPerDay: 2000 },
        { ingredient: 'guarana', mg: 130 },
        { ingredient: 'caffeine_anhydrous', mg: 100 },
        { ingredient: 'nicotinamide', mg: 30, ulMgPerDay: 900 },
        { ingredient: 'vitamin_b6', mg: 4, ulMgPerDay: 12 },
        { ingredient: 'vitamin_b12', mg: 0.009 },
      ],
      ...approved(),
    },
    {
      // No form choice needed, and a caffeine maximum high enough for the weight check to bind.
      id: 'strong',
      name: { cs: 'Silná' },
      filler: 'beetroot',
      recipe: [
        { ingredient: 'caffeine_anhydrous', mg: 100 },
        { ingredient: 'matcha', mg: 300 },
      ],
      ...approved(),
    },
  ],
  modules: [
    { id: 'theanine', name: { cs: 'Theanin' }, ingredients: [{ ingredient: 'l_theanine', mgPerServing: 100, ulMgPerDay: 400 }], contraindications: [], ...approved() },
    { id: 'bacopa', name: { cs: 'Bakopa' }, ingredients: [{ ingredient: 'bacopa', mgPerServing: 500 }], contraindications: ['medication'], ...approved() },
  ],
  capsules: [
    { id: '0', volumeMl: 0.68, fillMg: 450, ...approved() },
    { id: '00', volumeMl: 0.91, fillMg: 600, ...approved() },
  ],
  warnings: [
    { id: 'caffeine_statement', scope: 'caffeine', kind: 'regulatory', text: { cs: 'Obsahuje kofein (test).' }, order: 1, ...approved() },
    { id: 'dose_not_exceed', scope: 'general', kind: 'implementing', text: { cs: 'Nepřekračujte dávku (test).' }, order: 2, ...approved() },
    { id: 'keep_from_children', scope: 'storage', kind: 'implementing', text: { cs: 'Mimo dosah dětí (test).' }, order: 3, ...approved() },
    { id: 'ginseng_duration', scope: { ingredient: 'panax_ginseng' }, kind: 'monograph', text: { cs: 'Nejvýše 3 měsíce (test).' }, order: 4, ...approved() },
  ],
};
