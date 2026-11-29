// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { analyzeRecipe } from './analyze';
import { computeCost } from './cost';
import { dec } from './decimal';
import { costShares, hiddenCosts, scaleRecipe, shoppingList, whatIf } from './scenarios';
import {
  context,
  ingredient,
  line,
  recipe,
  referenceCake,
  referenceContext,
  referenceIngredients,
  settings,
} from './testing/fixtures';

describe('costShares', () => {
  it('reference cake: parts add up to the unit cost 31.875', () => {
    const r = computeCost('cake', referenceContext());
    if (!r.ok) throw new Error('expected cost');
    const s = costShares(r.cost);
    expect(s.packaging.toString()).toBe('1.2');
    expect(s.time.toString()).toBe('22.5'); // 90 min × 15/h
    expect(s.extras.toString()).toBe('1');
    expect(s.ingredients.toString()).toBe('7.175');
    expect(s.ingredients.plus(s.packaging).plus(s.time).plus(s.extras).toString()).toBe('31.875');
  });

  it('zero cost → all parts zero', () => {
    const r = computeCost('r', context([], [recipe('r')]));
    if (!r.ok) throw new Error('expected cost');
    const s = costShares(r.cost);
    expect([s.ingredients, s.packaging, s.time, s.extras].every((d) => d.isZero())).toBe(true);
  });
});

describe('hiddenCosts', () => {
  it('reference cake: box 1.20 + utilities 1.00 = 2.20 of 31.875', () => {
    const r = computeCost('cake', referenceContext());
    if (!r.ok) throw new Error('expected cost');
    const h = hiddenCosts(r.cost);
    expect(h.total.toString()).toBe('2.2');
    expect(h.share.toFixed(4)).toBe('0.0690');
  });

  it('includes hidden time and overheads', () => {
    const r = computeCost(
      'cake',
      referenceContext(referenceCake({ hiddenTimePct: 15, overheadPct: 10 })),
    );
    if (!r.ok) throw new Error('expected cost');
    const h = hiddenCosts(r.cost);
    expect(h.hiddenTime.toString()).toBe('3.375'); // 90 min × 15% = 13.5 min × 15/h
    expect(h.overhead.toString()).toBe('0.7175');
    expect(h.total.toString()).toBe('6.2925');
  });

  it('zero batch cost → share 0', () => {
    const r = computeCost('r', context([], [recipe('r')]));
    expect(r.ok && hiddenCosts(r.cost).share.toString()).toBe('0');
  });
});

describe('scaleRecipe', () => {
  it('scales ingredients, yield, time and custom lines; not packaging or utilities', () => {
    const r = referenceCake({
      lines: [line('flour', 300, 'g'), { id: 'c', kind: 'custom', label: 'Decor', cost: dec(2) }],
    });
    const x2 = scaleRecipe(r, dec(2));
    expect(x2.yieldQty.toString()).toBe('2');
    expect(x2.activeMinutes.toString()).toBe('180');
    expect(x2.lines[0]?.kind === 'ingredient' && x2.lines[0].qty.toString()).toBe('600');
    expect(x2.lines[1]?.kind === 'custom' && x2.lines[1].cost.toString()).toBe('4');
    expect(x2.packaging).toEqual(r.packaging);
    expect(x2.utilitiesPerBatch.toString()).toBe('1');
  });
});

describe('whatIf', () => {
  it('no changes → scenario equals base', () => {
    const ctx = referenceContext(referenceCake({ currentPrice: dec(40) }));
    const r = whatIf('cake', ctx, { discountPct: 0, ingredientPricePct: 0, batchFactor: 1 });
    expect(r?.basePrice.toString()).toBe('40');
    expect(r?.scenario.evaluation.profit.toString()).toBe(r?.base.evaluation.profit.toString());
    expect(r?.base.batchProfit.toString()).toBe('8.125');
  });

  it('a 10% discount on 40 lowers the price to 36', () => {
    const ctx = referenceContext(referenceCake({ currentPrice: dec(40) }));
    const r = whatIf('cake', ctx, { discountPct: 10, ingredientPricePct: 0, batchFactor: 1 });
    expect(r?.scenario.evaluation.customerPrice.toString()).toBe('36');
    expect(r?.scenario.evaluation.profit.toString()).toBe('4.125');
  });

  it('+20% ingredient prices raise the cost by 20% of 7.175', () => {
    const ctx = referenceContext(referenceCake({ currentPrice: dec(40) }));
    const r = whatIf('cake', ctx, { discountPct: 0, ingredientPricePct: 20, batchFactor: 1 });
    expect(r?.scenario.unitCost.toString()).toBe('33.31');
  });

  it('a double batch spreads the per-batch utilities', () => {
    const ctx = referenceContext(referenceCake({ currentPrice: dec(40) }));
    const r = whatIf('cake', ctx, { discountPct: 0, ingredientPricePct: 0, batchFactor: 2 });
    expect(r?.scenario.unitCost.toString()).toBe('31.375'); // utilities 1.00 shared by 2
    expect(r?.scenario.yieldQty.toString()).toBe('2');
    expect(r?.scenario.batchProfit.toString()).toBe('17.25');
  });

  it('uses the recommended price when there is no current price', () => {
    const r = whatIf('cake', referenceContext(), {
      discountPct: 0,
      ingredientPricePct: 0,
      batchFactor: 1,
    });
    expect(r?.basePrice.toFixed(4)).toBe('45.5357');
  });

  it('undefined for unknown or invalid products', () => {
    const input = { discountPct: 0, ingredientPricePct: 0, batchFactor: 1 };
    expect(whatIf('nope', referenceContext(), input)).toBeUndefined();
    const bad = referenceContext(referenceCake({ targetMarginPct: 99 }), {}, [
      { id: 'mp', name: 'MP', feePct: 50, feeFixed: dec(0) },
    ]);
    const cake = bad.recipes.get('cake');
    if (cake) cake.channelId = 'mp';
    expect(whatIf('cake', bad, input)).toBeUndefined();
  });
});

describe('shoppingList', () => {
  it('×2 reference cake: quantities in purchase units, packs and cost', () => {
    const list = shoppingList('cake', referenceContext(), dec(2));
    if (!list) throw new Error('expected list');
    const butter = list.items.find((i) => i.ingredientId === 'butter');
    expect(butter?.qty.toString()).toBe('400');
    expect(butter?.unit).toBe('g');
    expect(butter?.packs?.toString()).toBe('2');
    expect(butter?.cost?.toString()).toBe('6');
    const eggs = list.items.find((i) => i.ingredientId === 'eggs');
    expect(eggs?.qty.toString()).toBe('8');
    expect(eggs?.packs?.toString()).toBe('1');
    // Ingredients 7.175 × 2 + box 1.20 × 2
    expect(list.total.toString()).toBe('16.75');
    expect(list.extras).toEqual([{ label: 'Box', cost: dec('2.4') }]);
    expect(list.incomplete).toBe(false);
  });

  it('merges the same ingredient across units and includes losses', () => {
    const ings = [ingredient('flour', 1000, 'g', '2', { densityGPerMl: dec('0.5'), wastePct: 10 })];
    const r = recipe('r', { lines: [line('flour', 450, 'g', 'a'), line('flour', 1, 'cup', 'b')] });
    const list = shoppingList('r', context(ings, [r], settings({ cupMl: dec(250) })), dec(1));
    const item = list?.items[0];
    expect(item?.qty.toString()).toBe('638.88888888888888889'); // (450 + 125) / 0.9
    expect(item?.cost?.toFixed(4)).toBe('1.2778'); // 575 g × 0.002 ÷ 0.9
  });

  it('marks unconvertible or unpriced items, keeping the typed unit', () => {
    const ings = [ingredient('sugar', 1000, 'g', '1.5'), ingredient('x', 1, 'pcs', undefined)];
    const r = recipe('r', {
      lines: [line('sugar', 2, 'cup'), line('x', 3, 'pcs'), line('ghost', 1, 'g')],
    });
    const list = shoppingList('r', context(ings, [r]), dec(1));
    expect(list?.incomplete).toBe(true);
    const sugar = list?.items.find((i) => i.ingredientId === 'sugar');
    expect(sugar).toMatchObject({ unit: 'cup' });
    expect(sugar?.cost).toBeUndefined();
    expect(list?.items.find((i) => i.ingredientId === 'x')?.cost).toBeUndefined();
  });

  it('expands sub-recipes into their ingredients', () => {
    const ings = [...referenceIngredients(), ingredient('cream', 500, 'ml', '5')];
    const frosting = recipe('frosting', {
      yieldQty: dec(500),
      yieldUnit: 'g',
      lines: [line('cream', 250, 'ml'), line('sugar', 250, 'g')],
    });
    const cake = referenceCake({
      lines: [{ id: 's', kind: 'subrecipe', refId: 'frosting', qty: dec(200), unit: 'g' }],
      packaging: [],
    });
    const list = shoppingList('cake', context(ings, [cake, frosting]), dec(1));
    expect(list?.items.find((i) => i.ingredientId === 'cream')?.qty.toString()).toBe('100');
    expect(list?.items.find((i) => i.ingredientId === 'sugar')?.qty.toString()).toBe('100');
  });

  it('undefined for an unknown product', () => {
    expect(shoppingList('nope', referenceContext(), dec(1))).toBeUndefined();
  });

  it('skips broken sub-recipes, zero lines; per-unit packaging; mixed units without density', () => {
    const ings = [
      ingredient('sugar', 1000, 'g', '1.5'),
      ingredient('bag', 0, 'pcs', '1', { kind: 'packaging' }),
    ];
    const broken = recipe('broken', { yieldQty: dec(0) });
    const r = recipe('r', {
      yieldQty: dec(3),
      lines: [
        { id: 'a', kind: 'subrecipe', refId: 'ghost', qty: dec(1), unit: 'pcs' },
        { id: 'b', kind: 'subrecipe', refId: 'broken', qty: dec(1), unit: 'pcs' },
        { id: 'c', kind: 'subrecipe', refId: 'sub', qty: dec(1), unit: 'g' },
        line('sugar', 0, 'g', 'z'),
        line('sugar', 100, 'g', 'g1'),
        line('sugar', 1, 'cup', 'g2'),
      ],
      packaging: [
        line('bag', 1, 'pcs', 'p1'),
        line('bag', 0, 'pcs', 'p0'),
        { id: 'p2', kind: 'custom', label: 'Ribbon', cost: dec('0.5') },
      ],
    });
    const sub = recipe('sub', { yieldQty: dec(1), yieldUnit: 'pcs' }); // g → pcs: not convertible
    const list = shoppingList('r', context(ings, [r, broken, sub]), dec(1));
    const sugar = list?.items.find((i) => i.ingredientId === 'sugar');
    expect(sugar).toMatchObject({ unit: 'g' });
    expect(sugar?.qty.toString()).toBe('100'); // first need only: units differ and can't convert
    const bag = list?.items.find((i) => i.ingredientId === 'bag');
    expect(bag?.qty.toString()).toBe('3');
    expect(bag?.packs).toBeUndefined();
    expect(list?.extras).toEqual([{ label: 'Ribbon', cost: dec('1.5') }]);
  });

  it('agrees with the engine for ×1', () => {
    const ctx = referenceContext();
    const a = analyzeRecipe('cake', ctx);
    const list = shoppingList('cake', ctx, dec(1));
    expect(a.ok && list?.total.eq(a.cost.ingredientsCost.plus(a.cost.packagingBatch))).toBe(true);
  });
});

describe('compareChannels', () => {
  it('prices match the formula S for every channel', async () => {
    const { compareChannels } = await import('./scenarios');
    const channels = [
      { id: 'mp', name: 'Marketplace', feePct: 12, feeFixed: dec('0.30') },
      { id: 'dl', name: 'Delivery', feePct: 25, feeFixed: dec(0) },
    ];
    const ctx = referenceContext(referenceCake({ currentPrice: dec(50) }), {}, channels);
    const rows = compareChannels('cake', ctx);
    expect(rows.map((r) => r.channelId)).toEqual([undefined, 'mp', 'dl']);
    // S = (31.875 + f_fix) / (1 − 0.30 − f_pct)
    expect(rows[0]?.recommendedPrice?.toFixed(4)).toBe('45.5357');
    expect(rows[1]?.recommendedPrice?.toFixed(4)).toBe('55.4741');
    expect(rows[2]?.recommendedPrice?.toFixed(4)).toBe('70.8333');
    // At the current price 50: profit 18.125 direct; with 12% + 0.30: 50×0.88 − 0.30 − 31.875
    expect(rows[0]?.evaluation?.profit.toString()).toBe('18.125');
    expect(rows[1]?.evaluation?.profit.toString()).toBe('11.825');
  });

  it('marks channels where margin + fee ≥ 100% and handles unknown products', async () => {
    const { compareChannels } = await import('./scenarios');
    const ctx = referenceContext(referenceCake(), {}, [
      { id: 'x', name: 'X', feePct: 80, feeFixed: dec(0) },
    ]);
    const rows = compareChannels('cake', ctx);
    expect(rows[1]?.recommendedPrice).toBeNull();
    expect(rows[1]?.evaluation).toBeNull();
    expect(compareChannels('nope', ctx)).toEqual([]);
  });
});
