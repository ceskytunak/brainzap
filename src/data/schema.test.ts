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
    expect(() => assertNoDrafts(data)).toThrow('Production build refused: unapproved data entries: module:ginseng');
  });
});
