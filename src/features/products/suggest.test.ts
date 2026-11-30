import { describe, expect, it } from 'vitest';
import { getTemplate, type RecipeLineRecord } from '../../data';
import { suggestIngredients } from './suggest';

/** A product with the given library ingredients (ids = seed keys). */
function product(
  name: string,
  seedKeys: string[],
  extra: { templateKey?: string; kind?: 'food' | 'candle' | 'soap' | 'other' } = {},
) {
  const lines: RecipeLineRecord[] = seedKeys.map((k) => ({
    id: `l-${k}`,
    kind: 'ingredient',
    refId: k,
    qty: '1',
    unit: 'g',
  }));
  return {
    recipe: {
      name,
      kind: extra.kind ?? 'food',
      templateKey: extra.templateKey,
      lines,
      packaging: [],
    },
    ingredients: seedKeys.map((k) => ({ id: k, seedKey: k })),
  };
}

const keys = (s: { seedKey: string }[]) => s.map((x) => x.seedKey);

describe('suggest ingredients (offline, from the built-in products)', () => {
  it('a cake from the template with 2 lines removed: those come first, with the template amounts', () => {
    const cake = getTemplate('cake');
    if (!cake) throw new Error('no cake');
    const kept = cake.lines.slice(2).map((l) => l.seedKey);
    const { recipe, ingredients } = product('Шоколадний торт', kept, { templateKey: 'cake' });
    const s = suggestIngredients(recipe, ingredients, 'lines');
    expect(keys(s.slice(0, 2)).sort()).toEqual(
      cake.lines
        .slice(0, 2)
        .map((l) => l.seedKey)
        .sort(),
    );
    const first = cake.lines[0];
    expect(s.find((x) => x.seedKey === first?.seedKey)).toMatchObject({
      qty: first?.qty,
      unit: first?.unit,
      fromTemplate: 'cake',
    });
  });

  it('never suggests what is already in the product; at most 12', () => {
    const { recipe, ingredients } = product('Торт', ['flour_all_purpose', 'sugar', 'egg']);
    const s = suggestIngredients(recipe, ingredients, 'lines');
    expect(keys(s)).not.toContain('flour_all_purpose');
    expect(keys(s)).not.toContain('egg');
    expect(s.length).toBeGreaterThan(0);
    expect(s.length).toBeLessThanOrEqual(12);
  });

  it('an empty product found by its name in any language: "Pelmeni" → minced meat, onion…', () => {
    const { recipe, ingredients } = product('Пельмені домашні', []);
    const s = keys(suggestIngredients(recipe, ingredients, 'lines'));
    expect(s.slice(0, 7)).toEqual(expect.arrayContaining(['minced_meat', 'onion']));
    const en = keys(suggestIngredients(product('Borscht', []).recipe, [], 'lines'));
    expect(en).toEqual(expect.arrayContaining(['beet', 'cabbage', 'potato']));
  });

  it('a product with its own name but similar ingredients gets the rest of that kind of product', () => {
    const { recipe, ingredients } = product('Мій фірмовий', ['mascarpone', 'ladyfingers', 'egg']);
    const s = keys(suggestIngredients(recipe, ingredients, 'lines'));
    expect(s.slice(0, 4)).toEqual(expect.arrayContaining(['instant_coffee']));
  });

  it('packaging suggestions come from the packaging of similar products', () => {
    const { recipe, ingredients } = product('Варення', []);
    expect(keys(suggestIngredients(recipe, ingredients, 'packaging'))).toContain('jar_with_lid');
  });

  it('candles get candle things, not flour', () => {
    const { recipe, ingredients } = product('Свічка', ['soy_wax'], { kind: 'candle' });
    const s = keys(suggestIngredients(recipe, ingredients, 'lines'));
    expect(s).toContain('wick_cotton');
    expect(s).not.toContain('flour_all_purpose');
  });

  it('nothing to go on → common basics (never empty for food)', () => {
    const { recipe, ingredients } = product('Xyz', []);
    const s = keys(suggestIngredients(recipe, ingredients, 'lines'));
    expect(s).toEqual(expect.arrayContaining(['flour_all_purpose', 'sugar', 'egg']));
  });
});
