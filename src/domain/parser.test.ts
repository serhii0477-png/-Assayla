// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { dec } from './decimal';
import { matchLexicon, parseIngredientLine, stem, type LexiconEntry } from './parser';
import { toBase } from './units';

/** A small lexicon like the seed library (M2) will provide: display name first, then synonyms. */
const LEXICON: LexiconEntry[] = [
  { id: 'flour', names: ['flour', 'борошно', 'wheat flour'] },
  { id: 'sugar', names: ['sugar', 'цукор', 'цукру'] },
  { id: 'butter', names: ['butter', 'вершкове масло', 'масло'] },
  { id: 'cocoa', names: ['cocoa', 'какао'] },
  { id: 'egg', names: ['egg', 'яйце', 'яйця', 'яєць'] },
  { id: 'milk', names: ['milk', 'молоко'] },
  { id: 'honey', names: ['honey', 'мед'] },
  { id: 'salt', names: ['salt', 'сіль', 'солі'] },
  { id: 'vanilla', names: ['vanilla extract', 'vanilla', 'ваніль'] },
  { id: 'water', names: ['water', 'вода'] },
  { id: 'cream_cheese', names: ['cream cheese', 'вершковий сир'] },
  { id: 'soy_wax', names: ['soy wax', 'соєвий віск'] },
  { id: 'box', names: ['box', 'коробка'] },
];

type Expected = [qty: string, unit: string, matchId: string | undefined];

/** TZ §7 table + more lines in en and uk (≥ 30 required). */
const CASES: [input: string, expected: Expected][] = [
  // — TZ table —
  ['300g flour', ['300', 'g', 'flour']],
  ['300 г борошна', ['300', 'g', 'flour']],
  ['1,5 кг цукру', ['1.5', 'kg', 'sugar']],
  ['2 cups sugar', ['2', 'cup', 'sugar']],
  ['½ cup butter', ['0.5', 'cup', 'butter']],
  ['1 1/2 tbsp cocoa', ['1.5', 'tbsp', 'cocoa']],
  ['3 яйця', ['3', 'pcs', 'egg']],
  ['2 склянки молока', ['2', 'cup', 'milk']],
  // — English —
  ['300 g flour', ['300', 'g', 'flour']],
  ['2 cups of sugar', ['2', 'cup', 'sugar']],
  ['1/2 tsp salt', ['0.5', 'tsp', 'salt']],
  ['1½ cups milk', ['1.5', 'cup', 'milk']],
  ['3 eggs', ['3', 'pcs', 'egg']],
  ['1 egg', ['1', 'pcs', 'egg']],
  ['2 lbs butter', ['2', 'lb', 'butter']],
  ['8 oz cream cheese', ['8', 'oz', 'cream_cheese']],
  ['250ml milk', ['250', 'ml', 'milk']],
  ['1.5 l water', ['1.5', 'l', 'water']],
  ['1 tablespoon honey', ['1', 'tbsp', 'honey']],
  ['2 teaspoons vanilla extract', ['2', 'tsp', 'vanilla']],
  ['4 fl oz water', ['4', 'fl_oz', 'water']],
  ['0.5kg Wheat Flour', ['0.5', 'kg', 'flour']],
  ['2 pieces box', ['2', 'pcs', 'box']],
  ['Flour 300 g', ['300', 'g', 'flour']],
  ['2 lemons', ['2', 'pcs', undefined]],
  ['500 grams soy wax', ['500', 'g', 'soy_wax']],
  // — Ukrainian —
  ['1 ст.л. какао', ['1', 'tbsp', 'cocoa']],
  ['1 ст. л. меду', ['1', 'tbsp', 'honey']],
  ['2 ч.л. ванілі', ['2', 'tsp', 'vanilla']],
  ['0,5 л води', ['0.5', 'l', 'water']],
  ['250 мл молока', ['250', 'ml', 'milk']],
  ['200 гр масла', ['200', 'g', 'butter']],
  ['1 склянка цукру', ['1', 'cup', 'sugar']],
  ['5 шт яєць', ['5', 'pcs', 'egg']],
  ['100 грамів какао', ['100', 'g', 'cocoa']],
  ['борошно 300 г', ['300', 'g', 'flour']],
  ['2 столові ложки меду', ['2', 'tbsp', 'honey']],
  ['1 чайна ложка солі', ['1', 'tsp', 'salt']],
  ['½ склянки молока', ['0.5', 'cup', 'milk']],
  ['200 г вершкового масла', ['200', 'g', 'butter']],
  ['300 г соєвого воску', ['300', 'g', 'soy_wax']],
  ['10 коробок', ['10', 'pcs', 'box']],
  ['1 кг борошна пшеничного', ['1', 'kg', 'flour']],
];

describe('parseIngredientLine', () => {
  it('has at least 30 test lines (TZ §7)', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(30);
  });

  it.each(CASES)('%s', (input, [qty, unit, matchId]) => {
    const r = parseIngredientLine(input, LEXICON);
    expect(r).not.toBeNull();
    expect(r?.qty.toString()).toBe(qty);
    expect(r?.unit).toBe(unit);
    expect(r?.match?.id).toBe(matchId);
  });

  it('keeps the unit as typed; 1,5 кг equals 1500 g', () => {
    const r = parseIngredientLine('1,5 кг цукру', LEXICON);
    expect(r && toBase(r.qty, r.unit, dec(250)).toString()).toBe('1500');
  });

  it('assumes pcs when no unit is typed', () => {
    const r = parseIngredientLine('3 яйця', LEXICON);
    expect(r?.unitExplicit).toBe(false);
    expect(parseIngredientLine('300 г борошна', LEXICON)?.unitExplicit).toBe(true);
  });

  it('returns the cleaned typed name; unknown names have no match', () => {
    const r = parseIngredientLine('2 cups of Almond Milk!', LEXICON);
    expect(r?.name).toBe('almond milk');
    expect(r?.match).toBeUndefined();
  });

  it.each(['пара крапель ванілі', 'щіпка солі', 'to taste', '', '   ', '1/0 cup flour', '300 г'])(
    'does not recognise %j → manual form, no error',
    (input) => {
      expect(parseIngredientLine(input, LEXICON)).toBeNull();
    },
  );

  it('works without a lexicon', () => {
    expect(parseIngredientLine('300 г борошна')).toMatchObject({ unit: 'g', name: 'борошна' });
  });

  it('handles ⅓ precisely as a decimal fraction', () => {
    expect(parseIngredientLine('⅓ cup milk')?.qty.toFixed(4)).toBe('0.3333');
  });
});

describe('name matching', () => {
  it('stems Ukrainian endings and English plurals', () => {
    expect(stem('борошна')).toBe(stem('борошно'));
    expect(stem('молока')).toBe(stem('молоко'));
    expect(stem('cherries')).toBe('cherry');
    expect(stem('tomatoes')).toBe('tomato');
    expect(stem('glass')).toBe('glass');
  });

  it('does not guess between several fuzzy candidates', () => {
    const lex: LexiconEntry[] = [
      { id: 'a', names: ['сирок'] },
      { id: 'b', names: ['сирон'] },
    ];
    expect(matchLexicon('сирох', lex)).toBeUndefined();
  });

  it('returns undefined for empty names', () => {
    expect(matchLexicon('  ', LEXICON)).toBeUndefined();
  });
});
