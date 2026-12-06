import { describe, expect, test } from 'vitest';
import { fixtureDataset } from '../lib/calculator/__fixtures__/dataset';
import { assertNoDrafts, listDrafts, parseDataset } from './schema';

const clone = () => structuredClone(fixtureDataset);

describe('parseDataset', () => {
  test('accepts the fixture', () => expect(() => parseDataset(fixtureDataset)).not.toThrow());

  test('rejects an approved entry without sources', () => {
    const data = clone();
    data.ingredients[0]!.sources = [];
    expect(() => parseDataset(data)).toThrow(/approved entries need at least one source/);
  });

  test('accepts a draft entry without sources', () => {
    const data = clone();
    data.ingredients[0]!.status = 'draft';
    data.ingredients[0]!.sources = [];
    expect(() => parseDataset(data)).not.toThrow();
  });

  test('rejects caffeine shares that do not sum to 1', () => {
    const data = clone();
    data.bases[0]!.caffeineShare[0]!.share = 0.8;
    expect(() => parseDataset(data)).toThrow(/shares sum to/);
  });

  test('rejects a reference to an unknown ingredient', () => {
    const data = clone();
    data.modules[0]!.ingredients[0]!.ingredient = 'unicorn_dust';
    expect(() => parseDataset(data)).toThrow(/unknown ingredient "unicorn_dust"/);
  });

  test('rejects an ingredient used in the wrong role', () => {
    const data = clone();
    data.bases[0]!.filler = 'matcha';
    expect(() => parseDataset(data)).toThrow(/has role caffeine_source, expected filler/);
  });

  test('rejects min > max caffeine content', () => {
    const data = clone();
    data.ingredients[1]!.caffeineMgPerG = { min: 40, max: 35 };
    expect(() => parseDataset(data)).toThrow(/min must be <= max/);
  });

  test('rejects a caffeine source without caffeine content', () => {
    const data = clone();
    delete data.ingredients[1]!.caffeineMgPerG;
    expect(() => parseDataset(data)).toThrow(/caffeine sources need caffeineMgPerG/);
  });

  test('rejects duplicate ids', () => {
    const data = clone();
    data.capsules.push(structuredClone(data.capsules[0]!));
    expect(() => parseDataset(data)).toThrow(/duplicate id "0"/);
  });
});

describe('drafts', () => {
  test('an approved dataset passes the production gate', () => {
    expect(listDrafts(fixtureDataset)).toEqual([]);
    expect(() => assertNoDrafts(fixtureDataset)).not.toThrow();
  });
  test('a single draft blocks the production gate', () => {
    const data = clone();
    data.modules[1]!.status = 'draft';
    expect(() => assertNoDrafts(data)).toThrow('Production build refused: unapproved data entries: module:bacopa');
  });
});

describe('parseDataset strictness and gaps', () => {
  test('rejects a misspelled key on a module ingredient', () => {
    const data = clone();
    const entry = data.modules[0]!.ingredients[0]! as Record<string, unknown>;
    delete entry.ulMgPerDay;
    entry.ulMgPerday = 12;
    expect(() => parseDataset(data)).toThrow(/ulMgPerday/);
  });

  test('rejects an unknown top-level key', () => {
    const data = { ...clone(), extra: [] };
    expect(() => parseDataset(data)).toThrow(/extra/);
  });

  test('rejects caffeineMgPerG on a non-caffeine ingredient', () => {
    const data = clone();
    data.ingredients[3]!.caffeineMgPerG = { min: 1, max: 2 };
    expect(() => parseDataset(data)).toThrow(/only caffeine_source ingredients may declare caffeineMgPerG/);
  });

  test('gives a clear message for an unquoted capsule id', () => {
    const data = clone();
    (data.capsules[0] as unknown as Record<string, unknown>).id = 0;
    expect(() => parseDataset(data)).toThrow(/capsule id must be the string "0" or "00" \(quote it in YAML\)/);
  });

  test('rejects an ingredient listed twice in a base', () => {
    const data = clone();
    data.bases[0]!.caffeineShare = [
      { ingredient: 'caffeine_anhydrous', share: 0.5 },
      { ingredient: 'caffeine_anhydrous', share: 0.5 },
    ];
    expect(() => parseDataset(data)).toThrow(/ingredient "caffeine_anhydrous" listed twice/);
  });

  test('rejects an ingredient listed twice in a module', () => {
    const data = clone();
    data.modules[0]!.ingredients.push(structuredClone(data.modules[0]!.ingredients[0]!));
    expect(() => parseDataset(data)).toThrow(/ingredient "vitamin_b6" listed twice/);
  });

  test('rejects empty bases, capsules and ingredients but allows empty modules', () => {
    for (const key of ['bases', 'capsules', 'ingredients'] as const) {
      const data = clone();
      data[key] = [];
      expect(() => parseDataset(data)).toThrow(
        new RegExp(`Too small: expected array to have >=1 items\\n\\s+→ at ${key}\\n?`),
      );
    }
    const data = clone();
    data.modules = [];
    expect(() => parseDataset(data)).not.toThrow();
  });

  test('rejects a non-http source url', () => {
    const data = clone();
    data.ingredients[0]!.sources[0]!.url = 'javascript:alert(1)';
    expect(() => parseDataset(data)).toThrow(/Invalid URL\n\s+→ at ingredients\[0\]\.sources\[0\]\.url/);
  });

  test('rejects a blank name', () => {
    const data = clone();
    data.ingredients[0]!.name.cs = '   ';
    expect(() => parseDataset(data)).toThrow(/Too small: expected string to have >=1 characters\n\s+→ at ingredients\[0\]\.name\.cs/);
  });

  test('rejects an id that is not lower_snake_case', () => {
    const data = clone();
    data.modules[0]!.id = 'B-Vitamins';
    expect(() => parseDataset(data)).toThrow(/lower_snake_case/);
  });

  test('rejects a role mismatch in a module', () => {
    const data = clone();
    data.modules[0]!.ingredients[0]!.ingredient = 'matcha';
    expect(() => parseDataset(data)).toThrow(/has role caffeine_source, expected module_active/);
  });

  test('rejects a role mismatch in caffeineShare', () => {
    const data = clone();
    data.bases[0]!.caffeineShare[0]!.ingredient = 'beetroot';
    expect(() => parseDataset(data)).toThrow(/has role filler, expected caffeine_source/);
  });

  test('accepts shares 0.1 + 0.2 + 0.7', () => {
    const data = clone();
    data.bases[0]!.caffeineShare = [
      { ingredient: 'caffeine_anhydrous', share: 0.1 },
      { ingredient: 'matcha', share: 0.2 },
      { ingredient: 'guarana', share: 0.7 },
    ];
    expect(() => parseDataset(data)).not.toThrow();
  });

  test('rejects a duplicate ingredient id', () => {
    const data = clone();
    data.ingredients.push(structuredClone(data.ingredients[0]!));
    expect(() => parseDataset(data)).toThrow(/duplicate id "caffeine_anhydrous"/);
  });

  test('rejects zero share, volumeMl and mgPerServing', () => {
    const a = clone();
    a.bases[0]!.caffeineShare[0]!.share = 0;
    a.bases[0]!.caffeineShare[1]!.share = 0.95;
    expect(() => parseDataset(a)).toThrow(/Too small: expected number to be >0\n\s+→ at bases\[0\]\.caffeineShare\[0\]\.share/);
    const b = clone();
    b.capsules[0]!.volumeMl = 0;
    expect(() => parseDataset(b)).toThrow(/Too small: expected number to be >0\n\s+→ at capsules\[0\]\.volumeMl/);
    const c = clone();
    c.modules[0]!.ingredients[0]!.mgPerServing = 0;
    expect(() => parseDataset(c)).toThrow(/Too small: expected number to be >0\n\s+→ at modules\[0\]\.ingredients\[0\]\.mgPerServing/);
  });

  test('listDrafts covers all five collections', () => {
    const data = clone();
    data.capsules[0]!.status = 'draft';
    data.modules[0]!.status = 'draft';
    data.bases[0]!.status = 'draft';
    data.ingredients[0]!.status = 'draft';
    data.warnings[0]!.status = 'draft';
    expect(listDrafts(data)).toEqual([
      'ingredient:caffeine_anhydrous',
      'base:easy',
      'module:b_vitamins',
      'capsule:0',
      'warning:caffeine_statement',
    ]);
  });
});

describe('spec 12: fixed actives and override bounds', () => {
  const raw = () => clone() as any;
  const ing = (data: any, id: string) => data.ingredients.find((i: any) => i.id === id);
  const withGinseng = () => {
    const data = raw();
    data.bases[0].fixedActives = [{ ingredient: 'panax_ginseng', mgPerServing: 400, ulMgPerDay: 2000 }];
    return data;
  };

  test('a base may list fixed actives', () => {
    expect(() => parseDataset(withGinseng())).not.toThrow();
  });
  test('fixed actives must be module_active ingredients', () => {
    const data = withGinseng();
    data.bases[0].fixedActives = [{ ingredient: 'beetroot', mgPerServing: 400 }];
    expect(() => parseDataset(data)).toThrow(/expected module_active/);
  });
  test('fixed actives may not repeat an ingredient', () => {
    const data = withGinseng();
    data.bases[0].fixedActives.push({ ingredient: 'panax_ginseng', mgPerServing: 100 });
    expect(() => parseDataset(data)).toThrow(/listed twice/);
  });
  test('caffeineOverridePercent only on caffeine sources, within 0–100, min <= max', () => {
    const wrongRole = raw();
    ing(wrongRole, 'panax_ginseng').caffeineOverridePercent = { min: 1, max: 5 };
    expect(() => parseDataset(wrongRole)).toThrow(/only caffeine_source ingredients may declare caffeineOverridePercent/);
    const data = raw();
    ing(data, 'caffeine_anhydrous').caffeineOverridePercent = { min: 90, max: 101 };
    expect(() => parseDataset(data)).toThrow();
    ing(data, 'caffeine_anhydrous').caffeineOverridePercent = { min: 99, max: 98 };
    expect(() => parseDataset(data)).toThrow(/min must be <= max/);
    ing(data, 'caffeine_anhydrous').caffeineOverridePercent = { min: 90, max: 100 };
    expect(() => parseDataset(data)).not.toThrow();
  });
  test('extractRatioOverride only on module_active, at least 1, min <= max', () => {
    const data = raw();
    ing(data, 'panax_ginseng').extractRatioOverride = { min: 0.5, max: 4 };
    expect(() => parseDataset(data)).toThrow();
    ing(data, 'panax_ginseng').extractRatioOverride = { min: 5, max: 4 };
    expect(() => parseDataset(data)).toThrow(/min must be <= max/);
    ing(data, 'panax_ginseng').extractRatioOverride = { min: 1, max: 20 };
    expect(() => parseDataset(data)).not.toThrow();
    const wrongRole = raw();
    ing(wrongRole, 'beetroot').extractRatioOverride = { min: 1, max: 4 };
    expect(() => parseDataset(wrongRole)).toThrow(/only module_active ingredients may declare extractRatioOverride/);
  });
});

describe('spec 12.5: form choice and fixed actives', () => {
  const raw = () => clone() as any;
  const ing = (data: any, id: string) => data.ingredients.find((i: any) => i.id === id);

  test('a module may not contain an ingredient that is a fixed active of a base', () => {
    const data = raw();
    data.modules.push({ ...structuredClone(data.modules[0]), id: 'ginseng_extra', ingredients: [{ ingredient: 'panax_ginseng', mgPerServing: 200 }] });
    expect(() => parseDataset(data)).toThrow(/"panax_ginseng" is a fixed active of base "with_ginseng"/);
  });
  test('extractRatioOverride only on an ingredient that is a fixed active of some base', () => {
    const data = raw();
    ing(data, 'vitamin_b6').extractRatioOverride = { min: 1, max: 4 };
    expect(() => parseDataset(data)).toThrow(/extractRatioOverride is only for fixed actives/);
    const noBase = raw();
    delete noBase.bases.find((b: any) => b.id === 'with_ginseng').fixedActives;
    expect(() => parseDataset(noBase)).toThrow(/extractRatioOverride is only for fixed actives/);
  });
  test('formChoiceRequired needs override bounds', () => {
    const data = raw();
    ing(data, 'matcha').formChoiceRequired = true;
    expect(() => parseDataset(data)).toThrow(/formChoiceRequired needs override bounds/);
    ing(data, 'matcha').formChoiceRequired = false;
    expect(() => parseDataset(data)).toThrow(/formChoiceRequired needs override bounds/);
    const guarana = raw();
    ing(guarana, 'guarana').formChoiceRequired = true;
    expect(() => parseDataset(guarana)).not.toThrow();
  });
  test('a fixed active that needs a form choice must declare ulMgPerDay (review F5)', () => {
    const data = raw();
    delete data.bases.find((b: any) => b.id === 'with_ginseng').fixedActives[0].ulMgPerDay;
    expect(() => parseDataset(data)).toThrow(/fixed active needs ulMgPerDay/);
    // Without formChoiceRequired the UL stays optional.
    delete ing(data, 'panax_ginseng').formChoiceRequired;
    expect(() => parseDataset(data)).not.toThrow();
  });
  test('the fixture ginseng requires a form choice, with the owner-approved ratio 1–7:1', () => {
    expect(ing(raw(), 'panax_ginseng')).toMatchObject({ formChoiceRequired: true, extractRatioOverride: { min: 1, max: 7 } });
  });
  test('the fixture has no module ingredient that is a fixed active', () => {
    const fixed = new Set(fixtureDataset.bases.flatMap((b) => (b.fixedActives ?? []).map((f) => f.ingredient)));
    const inModules = fixtureDataset.modules.flatMap((m) => m.ingredients.map((e) => e.ingredient));
    expect(inModules.filter((id) => fixed.has(id))).toEqual([]);
  });
});

describe('review M5: no active rounds to 0 in a batch', () => {
  const raw = () => clone() as any;
  const ginseng = (data: any) => data.bases.find((b: any) => b.id === 'with_ginseng').fixedActives[0];

  test('a module dose below 1 mg in a batch of the minimum size (10 servings) is rejected', () => {
    const data = raw();
    data.modules.find((m: any) => m.id === 'b_vitamins').ingredients[0].mgPerServing = 0.09; // 0.9 mg per 10 servings
    expect(() => parseDataset(data)).toThrow(/less than 1 mg in a batch of 10 servings/);
    data.modules.find((m: any) => m.id === 'b_vitamins').ingredients[0].mgPerServing = 0.1; // exactly 1 mg
    expect(() => parseDataset(data)).not.toThrow();
  });
  test('a fixed active counts its physical mass at the maximum extract ratio', () => {
    const data = raw();
    ginseng(data).mgPerServing = 0.6; // 0.6 / 7 × 10 = 0.857 mg of extract
    expect(() => parseDataset(data)).toThrow(/less than 1 mg in a batch of 10 servings/);
    ginseng(data).mgPerServing = 7; // 7 / 7 × 10 = 10 mg
    expect(() => parseDataset(data)).not.toThrow();
  });
  test('a fixed active without an extract ratio counts its own dose', () => {
    const data = raw();
    const g = data.ingredients.find((i: any) => i.id === 'panax_ginseng');
    delete g.extractRatioOverride;
    delete g.formChoiceRequired;
    ginseng(data).mgPerServing = 0.6; // 6 mg: would fail at ratio 7, passes as plain root
    expect(() => parseDataset(data)).not.toThrow();
    ginseng(data).mgPerServing = 0.09;
    expect(() => parseDataset(data)).toThrow(/less than 1 mg in a batch of 10 servings/);
  });
});

describe('spec 13.3: label warnings', () => {
  const raw = () => clone() as any;
  const warning = (data: any, id: string) => data.warnings.find((w: any) => w.id === id);

  test('the fixture has general, caffeine, storage and ingredient-scoped warnings', () => {
    const scopes = fixtureDataset.warnings.map((w) => w.scope);
    expect(scopes).toEqual(expect.arrayContaining(['general', 'caffeine', 'storage', { ingredient: 'panax_ginseng' }]));
  });
  test('accepts a module-scoped warning', () => {
    const data = raw();
    data.warnings.push({ ...structuredClone(data.warnings[0]), id: 'bacopa_note', scope: { module: 'bacopa' } });
    expect(() => parseDataset(data)).not.toThrow();
  });
  test('rejects an unknown scope', () => {
    const data = raw();
    warning(data, 'caffeine_statement').scope = 'pregnancy';
    expect(() => parseDataset(data)).toThrow(/warnings\[\d+\]\.scope/);
    warning(data, 'caffeine_statement').scope = { base: 'easy' };
    expect(() => parseDataset(data)).toThrow(/warnings\[\d+\]\.scope/);
  });
  test('rejects a scope that names an unknown ingredient or module', () => {
    const data = raw();
    warning(data, 'ginseng_duration').scope = { ingredient: 'unicorn_dust' };
    expect(() => parseDataset(data)).toThrow(/unknown ingredient "unicorn_dust"/);
    warning(data, 'ginseng_duration').scope = { module: 'unicorn_module' };
    expect(() => parseDataset(data)).toThrow(/unknown module "unicorn_module"/);
  });
  test('rejects an unknown kind', () => {
    const data = raw();
    warning(data, 'caffeine_statement').kind = 'advice';
    expect(() => parseDataset(data)).toThrow(/warnings\[\d+\]\.kind/);
  });
  test('rejects a misspelled key and a blank text', () => {
    const data = raw();
    warning(data, 'caffeine_statement').texts = warning(data, 'caffeine_statement').text;
    expect(() => parseDataset(data)).toThrow(/texts/);
    const blank = raw();
    warning(blank, 'caffeine_statement').text.cs = '  ';
    expect(() => parseDataset(blank)).toThrow(/Too small: expected string to have >=1 characters\n\s+→ at warnings\[\d+\]\.text\.cs/);
  });
  test('rejects a duplicate warning id', () => {
    const data = raw();
    data.warnings.push(structuredClone(data.warnings[0]));
    expect(() => parseDataset(data)).toThrow(/duplicate id "caffeine_statement"/);
  });
  test('rejects an approved warning without sources', () => {
    const data = raw();
    warning(data, 'caffeine_statement').sources = [];
    expect(() => parseDataset(data)).toThrow(/approved entries need at least one source/);
  });
  test('a draft warning blocks the production gate', () => {
    const data = clone();
    data.warnings.find((w) => w.id === 'ginseng_duration')!.status = 'draft';
    expect(listDrafts(data)).toEqual(['warning:ginseng_duration']);
    expect(() => assertNoDrafts(data)).toThrow('Production build refused: unapproved data entries: warning:ginseng_duration');
  });
});
