// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { dec, parseIngredientLine } from '../domain';
import { localeDefaults } from './defaults';
import {
  LIBRARY,
  buildLexicon,
  ingredientDisplayName,
  libraryItem,
  searchLibrary,
} from './library';
import { TEMPLATE_GROUPS, TEMPLATES, getTemplate } from './templates';

describe('ingredient library (TZ §9)', () => {
  it('has about 100 items with unique keys, en/uk names and no prices', () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(100);
    expect(new Set(LIBRARY.map((i) => i.seedKey)).size).toBe(LIBRARY.length);
    for (const item of LIBRARY) {
      expect(item.names.en).toBeTruthy();
      expect(item.names.uk).toBeTruthy();
      expect(item).not.toHaveProperty('price');
      expect(item).not.toHaveProperty('purchasePrice');
      expect(dec(item.pack.qty).gt(0)).toBe(true);
    }
  });

  it('covers food, candle, soap and packaging', () => {
    const cats = new Set(LIBRARY.map((i) => i.category));
    for (const c of ['food', 'candle', 'soap', 'packaging'])
      expect(cats.has(c as never)).toBe(true);
  });

  it('every density / piece weight has a source', () => {
    for (const item of LIBRARY) {
      if (item.densityGPerMl || item.gramsPerPiece)
        expect(item.usdaFdcIds?.length).toBeGreaterThan(0);
    }
  });

  it('matches the TZ reference values (flour ≈ 0.53, sugar ≈ 0.85, water 1.00, milk ≈ 1.03, honey ≈ 1.42, butter ≈ 0.96, egg ≈ 50 g)', () => {
    const d = (k: string) => Number(libraryItem(k)?.densityGPerMl);
    expect(d('flour_all_purpose')).toBe(0.528);
    expect(d('sugar')).toBe(0.845);
    expect(d('water')).toBe(1);
    expect(d('milk')).toBe(1.031);
    expect(d('honey')).toBe(1.433);
    expect(d('butter')).toBe(0.959);
    expect(libraryItem('egg')?.gramsPerPiece).toBe('50');
  });

  it('display name follows the language unless renamed', () => {
    expect(
      ingredientDisplayName({ name: 'Борошно пшеничне', seedKey: 'flour_all_purpose' }, 'en'),
    ).toBe('All-purpose flour');
    expect(ingredientDisplayName({ name: '', seedKey: 'egg' }, 'uk')).toBe('Яйце');
    expect(ingredientDisplayName({ name: 'Моє борошно', seedKey: 'flour_all_purpose' }, 'en')).toBe(
      'Моє борошно',
    );
    expect(ingredientDisplayName({ name: 'Custom' }, 'uk')).toBe('Custom');
  });

  it('the parser recognises library names in both languages', () => {
    const lexicon = buildLexicon([], 'uk');
    const cases: [string, string][] = [
      ['300 г борошна', 'lib:flour_all_purpose'],
      ['1,5 кг цукру', 'lib:sugar'],
      ['3 яйця', 'lib:egg'],
      ['2 склянки молока', 'lib:milk'],
      ['200 г вершкового масла', 'lib:butter'],
      ['500 г соєвого воску', 'lib:soy_wax'],
      ['2 cups sugar', 'lib:sugar'],
      ['300g flour', 'lib:flour_all_purpose'],
      ['1 1/2 tbsp cocoa', 'lib:cocoa'],
      ['50 ml fragrance oil', 'lib:fragrance_oil'],
      ['1 коробка для торта', 'lib:cake_box'],
    ];
    for (const [line, id] of cases)
      expect(parseIngredientLine(line, lexicon)?.match?.id, line).toBe(id);
  });

  it('user ingredients come first in the lexicon', () => {
    const lexicon = buildLexicon(
      [{ id: 'u1', name: 'Борошно пшеничне', seedKey: 'flour_all_purpose' }],
      'uk',
    );
    expect(parseIngredientLine('300 г борошна', lexicon)?.match?.id).toBe('u1');
    expect(lexicon.some((e) => e.id === 'lib:flour_all_purpose')).toBe(false);
  });

  it('search finds by start of name and synonyms', () => {
    expect(searchLibrary('борош', 'uk')[0]?.seedKey).toMatch(/^flour_/);
    expect(searchLibrary('icing', 'en').map((i) => i.seedKey)).toContain('powdered_sugar');
    expect(searchLibrary('  ', 'en')).toEqual([]);
  });
});

describe('templates (TZ §7 feature 8)', () => {
  it('has 78 product templates plus blank', () => {
    expect(TEMPLATES).toHaveLength(79);
    expect(TEMPLATES.at(-1)?.key).toBe('blank');
    expect(new Set(TEMPLATES.map((t) => t.key)).size).toBe(TEMPLATES.length);
  });

  it('use only library ingredients, ≤ 8 items for quick price entry, no prices', () => {
    for (const t of TEMPLATES) {
      const items = [...t.lines, ...t.packaging];
      expect(items.length, t.key).toBeLessThanOrEqual(8);
      for (const l of items) {
        expect(libraryItem(l.seedKey), `${t.key}: ${l.seedKey}`).toBeDefined();
        expect(dec(l.qty).gt(0)).toBe(true);
      }
      expect(JSON.stringify(t)).not.toMatch(/price/i);
      expect(t.names.en && t.names.uk).toBeTruthy();
    }
  });

  it('"What do you make?" shows every template exactly once (blank is the skip button)', () => {
    const shown = TEMPLATE_GROUPS.flatMap((g) => [...g.templates] as string[]);
    expect(new Set(shown).size).toBe(shown.length);
    for (const key of shown) expect(getTemplate(key), key).toBeDefined();
    expect([...shown].sort()).toEqual(
      TEMPLATES.map((t) => t.key)
        .filter((k) => k !== 'blank')
        .sort(),
    );
    expect(getTemplate('missing')).toBeUndefined();
  });
});

describe('locale defaults (TZ §6, §9)', () => {
  it.each([
    ['uk-UA', 'UAH', 'metric', '250', 'uk'],
    ['uk', 'UAH', 'metric', '250', 'uk'],
    ['en-US', 'USD', 'us', '240', 'en'],
    ['en-GB', 'GBP', 'uk', '250', 'en'],
    ['pl-PL', 'PLN', 'metric', '250', 'pl'],
    ['de-DE', 'EUR', 'metric', '250', 'de'],
    ['es-MX', 'MXN', 'metric', '250', 'es'],
    ['es', 'EUR', 'metric', '250', 'es'],
    ['ru', 'USD', 'metric', '250', 'ru'],
    ['ru-KZ', 'KZT', 'metric', '250', 'ru'],
    ['fr', 'USD', 'metric', '250', 'en'],
    ['not a locale!!', 'USD', 'metric', '250', 'en'],
  ])('%s → %s, %s, cup %s ml, %s', (locale, currency, unitSystem, cupMl, language) => {
    expect(localeDefaults(locale)).toEqual({ currency, unitSystem, cupMl, language });
  });
});
