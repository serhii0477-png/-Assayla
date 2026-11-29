import { describe, expect, it } from 'vitest';
import type { Language } from '../config';
import { parseIngredientLine } from '../domain';
import { buildLexicon, LIBRARY } from './library';
import { TEMPLATES } from './templates';

/** Real-library parsing in every interface language (TZ §7 feature 4, §9). */
const CASES: Record<Language, [string, string, string, string][]> = {
  en: [
    ['300 g flour', '300', 'g', 'flour_all_purpose'],
    ['2 cups of sugar', '2', 'cup', 'sugar'],
    ['3 eggs', '3', 'pcs', 'egg'],
  ],
  uk: [
    ['300 г борошна', '300', 'g', 'flour_all_purpose'],
    ['2 ст. л. какао', '2', 'tbsp', 'cocoa'],
    ['3 яйця', '3', 'pcs', 'egg'],
  ],
  ru: [
    ['300 г муки', '300', 'g', 'flour_all_purpose'],
    ['200 граммов сливочного масла', '200', 'g', 'butter'],
    ['1 стакан сахара', '1', 'cup', 'sugar'],
    ['2 ч. л. соли', '2', 'tsp', 'salt'],
    ['0,5 л молока', '0.5', 'l', 'milk'],
    ['3 яйца', '3', 'pcs', 'egg'],
    ['500 г соевого воска', '500', 'g', 'soy_wax'],
  ],
  pl: [
    ['300 g mąki', '300', 'g', 'flour_all_purpose'],
    ['2 łyżki cukru', '2', 'tbsp', 'sugar'],
    ['1 łyżeczka soli', '1', 'tsp', 'salt'],
    ['1 szklanka mleka', '1', 'cup', 'milk'],
    ['200 gramów masła', '200', 'g', 'butter'],
    ['3 jajka', '3', 'pcs', 'egg'],
    ['4 szt. jajek', '4', 'pcs', 'egg'],
  ],
  de: [
    ['300 g Mehl', '300', 'g', 'flour_all_purpose'],
    ['2 EL Zucker', '2', 'tbsp', 'sugar'],
    ['1 TL Salz', '1', 'tsp', 'salt'],
    ['250 ml Milch', '250', 'ml', 'milk'],
    ['1 Tasse Haferflocken', '1', 'cup', 'oats'],
    ['3 Eier', '3', 'pcs', 'egg'],
    ['500 Gramm Sojawachs', '500', 'g', 'soy_wax'],
  ],
  es: [
    ['300 g de harina', '300', 'g', 'flour_all_purpose'],
    ['2 cucharadas de azúcar', '2', 'tbsp', 'sugar'],
    ['1 cucharadita de sal', '1', 'tsp', 'salt'],
    ['1 taza de leche', '1', 'cup', 'milk'],
    ['200 gramos de mantequilla', '200', 'g', 'butter'],
    ['3 huevos', '3', 'pcs', 'egg'],
    ['1,5 kg de cera de soja', '1.5', 'kg', 'soy_wax'],
  ],
};

describe('parser with the real library in all languages', () => {
  for (const [lang, cases] of Object.entries(CASES) as [Language, (typeof CASES)['en']][]) {
    const lexicon = buildLexicon([], lang);
    for (const [input, qty, unit, seedKey] of cases) {
      it(`${lang}: "${input}"`, () => {
        const r = parseIngredientLine(input, lexicon);
        expect(r?.qty.toFixed()).toBe(qty);
        expect(r?.unit).toBe(unit);
        expect(r?.match?.id).toBe(`lib:${seedKey}`);
      });
    }
  }
});

describe('library and templates are translated', () => {
  const langs: Language[] = ['en', 'uk', 'ru', 'pl', 'de', 'es'];
  it('every item and template has a name in each language', () => {
    for (const item of LIBRARY) for (const l of langs) expect(item.names[l]).toBeTruthy();
    for (const tpl of TEMPLATES) for (const l of langs) expect(tpl.names[l]).toBeTruthy();
  });
});
