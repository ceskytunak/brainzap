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

  test('rejects a base recipe without a caffeine source', () => {
    const data = clone();
    data.bases[1]!.recipe = [{ ingredient: 'vitamin_b6', mg: 4 }];
    expect(() => parseDataset(data)).toThrow(/recipe needs at least one caffeine_source/);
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
    expect(() => parseDataset(data)).toThrow(/duplicate id "00"/);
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
    expect(() => parseDataset(data)).toThrow(/capsule id must be the string "00" \(quote it in YAML\)/);
  });

  test('rejects the size 0 capsule: v3 offers only 00 (spec 14.1)', () => {
    const data = clone();
    data.capsules[0]!.id = '0' as never;
    expect(() => parseDataset(data)).toThrow(/capsule id must be the string "00"/);
  });

  test('rejects an ingredient listed twice in a base', () => {
    const data = clone();
    data.bases[1]!.recipe = [
      { ingredient: 'caffeine_anhydrous', mg: 50 },
      { ingredient: 'caffeine_anhydrous', mg: 50 },
    ];
    expect(() => parseDataset(data)).toThrow(/ingredient "caffeine_anhydrous" listed twice/);
  });

  test('rejects an ingredient listed twice in a module', () => {
    const data = clone();
    data.modules[0]!.ingredients.push(structuredClone(data.modules[0]!.ingredients[0]!));
    expect(() => parseDataset(data)).toThrow(/ingredient "l_theanine" listed twice/);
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

  test('rejects a filler or an unknown ingredient in a recipe', () => {
    const data = clone();
    data.bases[1]!.recipe[1]!.ingredient = 'beetroot';
    expect(() => parseDataset(data)).toThrow(/"beetroot" has role filler, expected caffeine_source or module_active/);
    data.bases[1]!.recipe[1]!.ingredient = 'unicorn_dust';
    expect(() => parseDataset(data)).toThrow(/unknown ingredient "unicorn_dust"/);
  });

  test('accepts a recipe of a single caffeine source', () => {
    const data = clone();
    data.bases[1]!.recipe = [{ ingredient: 'guarana', mg: 500 }];
    expect(() => parseDataset(data)).not.toThrow();
  });

  test('rejects an empty recipe and the removed v2 keys', () => {
    const empty = clone();
    empty.bases[1]!.recipe = [];
    expect(() => parseDataset(empty)).toThrow(/Too small: expected array to have >=1 items\n\s+→ at bases\[1\]\.recipe/);
    for (const key of ['caffeineShare', 'fixedActives']) {
      const data = clone() as any;
      data.bases[1][key] = [];
      expect(() => parseDataset(data)).toThrow(new RegExp(key));
    }
  });

  test('a capsule needs a positive fillMg (spec 14.1)', () => {
    const data = clone() as any;
    delete data.capsules[0].fillMg;
    expect(() => parseDataset(data)).toThrow(/capsules\[0\]\.fillMg/);
  });

  test('bulk density is optional and informational (spec 14.1)', () => {
    const data = clone();
    delete data.ingredients[0]!.bulkDensityGPerMl;
    expect(() => parseDataset(data)).not.toThrow();
  });

  test('rejects a duplicate ingredient id', () => {
    const data = clone();
    data.ingredients.push(structuredClone(data.ingredients[0]!));
    expect(() => parseDataset(data)).toThrow(/duplicate id "caffeine_anhydrous"/);
  });

  test('rejects zero recipe mg, volumeMl, fillMg and mgPerServing', () => {
    const a = clone();
    a.bases[0]!.recipe[0]!.mg = 0;
    expect(() => parseDataset(a)).toThrow(/Too small: expected number to be >0\n\s+→ at bases\[0\]\.recipe\[0\]\.mg/);
    const b = clone();
    b.capsules[0]!.volumeMl = 0;
    expect(() => parseDataset(b)).toThrow(/Too small: expected number to be >0\n\s+→ at capsules\[0\]\.volumeMl/);
    const f = clone();
    f.capsules[0]!.fillMg = 0;
    expect(() => parseDataset(f)).toThrow(/Too small: expected number to be >0\n\s+→ at capsules\[0\]\.fillMg/);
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
      'module:theanine',
      'capsule:00',
      'warning:caffeine_statement',
    ]);
  });
});

describe('spec 14: recipe entries and override bounds', () => {
  const raw = () => clone() as any;
  const ing = (data: any, id: string) => data.ingredients.find((i: any) => i.id === id);
  const easy = (data: any) => data.bases.find((b: any) => b.id === 'easy');
  const entry = (data: any, id: string) => easy(data).recipe.find((e: any) => e.ingredient === id);

  test('a recipe may mix caffeine sources and module_active ingredients', () => {
    expect(() => parseDataset(raw())).not.toThrow();
  });
  test('a recipe entry may not repeat an ingredient', () => {
    const data = raw();
    easy(data).recipe.push({ ingredient: 'panax_ginseng', mg: 100, ulMgPerDay: 2000 });
    expect(() => parseDataset(data)).toThrow(/listed twice/);
  });
  test('a recipe entry rejects a misspelled key', () => {
    const data = raw();
    entry(data, 'vitamin_b6').ulMgPerday = 12;
    expect(() => parseDataset(data)).toThrow(/ulMgPerday/);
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

describe('spec 12.5 / 14: form choice and recipe ingredients', () => {
  const raw = () => clone() as any;
  const ing = (data: any, id: string) => data.ingredients.find((i: any) => i.id === id);
  const ginseng = (data: any) => data.bases.find((b: any) => b.id === 'easy').recipe.find((e: any) => e.ingredient === 'panax_ginseng');

  test('a module may not contain an ingredient of a base recipe', () => {
    const data = raw();
    data.modules.push({ ...structuredClone(data.modules[0]), id: 'ginseng_extra', ingredients: [{ ingredient: 'panax_ginseng', mgPerServing: 200 }] });
    expect(() => parseDataset(data)).toThrow(/"panax_ginseng" is in the recipe of base "easy"/);
    const b6 = raw();
    b6.modules.push({ ...structuredClone(b6.modules[0]), id: 'b6_extra', ingredients: [{ ingredient: 'vitamin_b6', mgPerServing: 1 }] });
    expect(() => parseDataset(b6)).toThrow(/"vitamin_b6" is in the recipe of base "easy"/);
  });
  test('extractRatioOverride only on an ingredient of some base recipe', () => {
    const data = raw();
    ing(data, 'l_theanine').extractRatioOverride = { min: 1, max: 4 };
    expect(() => parseDataset(data)).toThrow(/extractRatioOverride is only for recipe ingredients/);
    const noBase = raw();
    const easy = noBase.bases.find((b: any) => b.id === 'easy');
    easy.recipe = easy.recipe.filter((e: any) => e.ingredient !== 'panax_ginseng');
    expect(() => parseDataset(noBase)).toThrow(/extractRatioOverride is only for recipe ingredients/);
  });
  test('formChoiceRequired needs override bounds', () => {
    const data = raw();
    ing(data, 'vitamin_b6').formChoiceRequired = true;
    expect(() => parseDataset(data)).toThrow(/formChoiceRequired needs override bounds/);
    ing(data, 'vitamin_b6').formChoiceRequired = false;
    expect(() => parseDataset(data)).toThrow(/formChoiceRequired needs override bounds/);
    const guarana = raw();
    ing(guarana, 'guarana').formChoiceRequired = true;
    expect(() => parseDataset(guarana)).not.toThrow();
  });
  test('a non-caffeine recipe entry that needs a form choice must declare ulMgPerDay (review F5)', () => {
    const data = raw();
    delete ginseng(data).ulMgPerDay;
    expect(() => parseDataset(data)).toThrow(/recipe entry needs ulMgPerDay/);
    // Without formChoiceRequired the UL stays optional.
    delete ing(data, 'panax_ginseng').formChoiceRequired;
    expect(() => parseDataset(data)).not.toThrow();
  });
  test('a caffeine source with a form choice needs no ulMgPerDay: the caffeine caps limit it', () => {
    const data = raw();
    ing(data, 'guarana').formChoiceRequired = true;
    expect(() => parseDataset(data)).not.toThrow();
  });
  test('the fixture ginseng requires a form choice, with the owner-approved ratio 1–7:1', () => {
    expect(ing(raw(), 'panax_ginseng')).toMatchObject({ formChoiceRequired: true, extractRatioOverride: { min: 1, max: 7 } });
  });
  test('the fixture has no module ingredient that is a recipe ingredient', () => {
    const inRecipe = new Set(fixtureDataset.bases.flatMap((b) => b.recipe.map((e) => e.ingredient)));
    const inModules = fixtureDataset.modules.flatMap((m) => m.ingredients.map((e) => e.ingredient));
    expect(inModules.filter((id) => inRecipe.has(id))).toEqual([]);
  });
  test('the fixture recipe has no vitamin B12 (owner, spec 14.4) and B6 at 4 mg', () => {
    const recipe = fixtureDataset.bases[0]!.recipe;
    expect(recipe.some((e) => e.ingredient === 'vitamin_b12')).toBe(false);
    expect(fixtureDataset.ingredients.some((i) => i.id === 'vitamin_b12')).toBe(false);
    expect(recipe.find((e) => e.ingredient === 'vitamin_b6')).toEqual({ ingredient: 'vitamin_b6', mg: 4, ulMgPerDay: 12 });
    expect(() => parseDataset(raw())).not.toThrow();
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
