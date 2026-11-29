// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { analyzeRecipe, computeImpact } from './analyze';
import { computeCost, findCycle } from './cost';
import { dec } from './decimal';
import type { Recipe } from './types';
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

describe('cost: edge cases (TZ §5)', () => {
  it('yield ≤ 0 is a validation error', () => {
    for (const y of [0, -1]) {
      const r = computeCost('cake', referenceContext(referenceCake({ yieldQty: dec(y) })));
      expect(r).toEqual({ ok: false, error: { code: 'invalid_yield', recipeId: 'cake' } });
    }
  });

  it('unknown recipe id', () => {
    expect(computeCost('nope', referenceContext()).ok).toBe(false);
    expect(analyzeRecipe('nope', referenceContext()).ok).toBe(false);
  });

  it('missing price → incomplete, lists the item, other lines still priced', () => {
    const ings = referenceIngredients().map((i) =>
      i.id === 'cocoa' ? { ...i, purchasePrice: undefined } : i,
    );
    const r = computeCost('cake', context(ings, [referenceCake()]));
    if (!r.ok) throw new Error('expected result');
    expect(r.complete).toBe(false);
    expect(r.issues).toEqual([{ code: 'missing_price', ingredientId: 'cocoa' }]);
    expect(r.cost.ingredientsCost.toString()).toBe('5.175');
  });

  it('zero purchase quantity counts as missing price', () => {
    const ings = [ingredient('x', 0, 'g', '1.00')];
    const r = computeCost('r', context(ings, [recipe('r', { lines: [line('x', 10, 'g')] })]));
    expect(r.ok && r.issues).toEqual([{ code: 'missing_price', ingredientId: 'x' }]);
  });

  it('lines with zero quantity are ignored', () => {
    const cake = referenceCake();
    cake.lines.push(line('cocoa', 0, 'g', 'zero'));
    const r = computeCost('cake', referenceContext(cake));
    if (!r.ok) throw new Error('expected result');
    expect(r.cost.ingredientsCost.toString()).toBe('7.175');
    expect(r.cost.lineCosts.at(-1)).toMatchObject({ lineId: 'zero', ignored: true });
  });

  it('conversion problems become issues, not guesses', () => {
    const ings = [ingredient('sugar', 1000, 'g', '1.50'), ingredient('egg', 10, 'pcs', '3')];
    const r = computeCost(
      'r',
      context(ings, [recipe('r', { lines: [line('sugar', 1, 'cup'), line('egg', 100, 'g')] })]),
    );
    if (!r.ok) throw new Error('expected result');
    expect(r.issues).toEqual([
      { code: 'needs_density', ingredientId: 'sugar' },
      { code: 'needs_piece_weight', ingredientId: 'egg' },
    ]);
  });

  it('reference to a deleted ingredient', () => {
    const r = computeCost('r', context([], [recipe('r', { lines: [line('ghost', 1, 'g')] })]));
    expect(r.ok && r.issues).toEqual([{ code: 'missing_ingredient', refId: 'ghost' }]);
  });

  it('waste is clamped to 90%', () => {
    const ings = [ingredient('x', 100, 'g', '10', { wastePct: 99 })];
    const r = computeCost('r', context(ings, [recipe('r', { lines: [line('x', 100, 'g')] })]));
    expect(r.ok && r.cost.ingredientsCost.toString()).toBe('100');
  });

  it('overhead is a % of ingredient cost; packaging from ingredients per unit × yield', () => {
    const ings = [
      ingredient('flour', 1000, 'g', '2'),
      ingredient('box', 10, 'pcs', '5', { kind: 'packaging' }),
    ];
    const r = computeCost(
      'r',
      context(ings, [
        recipe('r', {
          yieldQty: dec(12),
          lines: [line('flour', 500, 'g')],
          packaging: [line('box', 1, 'pcs')],
          overheadPct: 10,
        }),
      ]),
    );
    if (!r.ok) throw new Error('expected result');
    expect(r.cost.overhead.toString()).toBe('0.1');
    expect(r.cost.packagingPerUnit.toString()).toBe('0.5');
    expect(r.cost.packagingBatch.toString()).toBe('6');
    expect(r.cost.unitCost.toString()).toBe(dec('7.1').div(12).toString());
  });

  it('custom lines add their batch cost', () => {
    const r = computeCost(
      'r',
      context(
        [],
        [
          recipe('r', {
            yieldQty: dec(2),
            lines: [{ id: 'c', kind: 'custom', label: 'Decor', cost: dec('3.50') }],
          }),
        ],
      ),
    );
    expect(r.ok && r.cost.unitCost.toString()).toBe('1.75');
  });

  it('per-recipe hourly rate and target margin override settings', () => {
    const cake = referenceCake({ hourlyRate: dec(20), targetMarginPct: 40 });
    const r = analyzeRecipe('cake', referenceContext(cake));
    if (!r.ok) throw new Error('expected result');
    expect(r.cost.laborCost.toString()).toBe('30');
    expect(r.pricing.targetMargin.toString()).toBe('0.4');
  });

  it('options override the current price and channel', () => {
    const channel = { id: 'mp', name: 'Marketplace', feePct: 12, feeFixed: dec('0.30') };
    const ctx = referenceContext(referenceCake({ channelId: 'mp' }), {}, [channel]);
    const direct = analyzeRecipe('cake', ctx, { channelId: null, customerPrice: dec(40) });
    if (!direct.ok) throw new Error('expected result');
    expect(direct.channel).toBeUndefined();
    expect(direct.current?.status).toBe('caution');
  });
});

describe('sub-recipes', () => {
  const ings = [
    ingredient('cream', 500, 'ml', '5'),
    ingredient('sugar', 1000, 'g', '2'),
    ...referenceIngredients().filter((i) => i.id !== 'sugar'),
  ];
  // Frosting: 500 g yield, 30 minutes of work.
  const frosting = recipe('frosting', {
    yieldQty: dec(500),
    yieldUnit: 'g',
    lines: [line('cream', 250, 'ml'), line('sugar', 250, 'g')],
    activeMinutes: dec(30),
  });

  it('costs one unit of the sub-recipe × quantity in its yield units', () => {
    const cake = referenceCake();
    cake.lines.push({ id: 'f', kind: 'subrecipe', refId: 'frosting', qty: dec(200), unit: 'g' });
    const r = computeCost('cake', context(ings, [cake, frosting], settings()));
    if (!r.ok) throw new Error('expected result');
    // Frosting batch: 2.50 + 0.50 + 7.50 labour = 10.50 / 500 g → 0.021 per g → 200 g = 4.2
    expect(r.cost.lineCosts.at(-1)?.cost?.toString()).toBe('4.2');
    // Sub-recipe labour (200/500 × 7.50 = 3.00) and time (0.2 h) count as the maker's work.
    expect(r.cost.laborPerUnit.toString()).toBe('25.5');
    expect(r.cost.hoursPerUnit.toString()).toBe('1.7');
  });

  it('converts within the same dimension (0.2 kg of a 500 g yield)', () => {
    const cake = referenceCake();
    cake.lines.push({ id: 'f', kind: 'subrecipe', refId: 'frosting', qty: dec('0.2'), unit: 'kg' });
    const r = computeCost('cake', context(ings, [cake, frosting]));
    expect(r.ok && r.cost.lineCosts.at(-1)?.cost?.toString()).toBe('4.2');
  });

  it('unit dimension mismatch is an issue', () => {
    const cake = referenceCake();
    cake.lines.push({ id: 'f', kind: 'subrecipe', refId: 'frosting', qty: dec(1), unit: 'pcs' });
    const r = computeCost('cake', context(ings, [cake, frosting]));
    expect(r.ok && r.issues).toEqual([{ code: 'subrecipe_unit_mismatch', refId: 'frosting' }]);
  });

  it('propagates missing prices from the sub-recipe', () => {
    const noCream = ings.map((i) => (i.id === 'cream' ? { ...i, purchasePrice: undefined } : i));
    const cake = referenceCake();
    cake.lines.push({ id: 'f', kind: 'subrecipe', refId: 'frosting', qty: dec(100), unit: 'g' });
    const r = computeCost('cake', context(noCream, [cake, frosting]));
    expect(r.ok && r.complete).toBe(false);
    expect(r.ok && r.issues).toEqual([{ code: 'missing_price', ingredientId: 'cream' }]);
  });

  it('missing or invalid sub-recipe is an issue', () => {
    const broken = recipe('broken', { yieldQty: dec(0) });
    const cake = referenceCake();
    cake.lines.push(
      { id: 'a', kind: 'subrecipe', refId: 'ghost', qty: dec(1), unit: 'pcs' },
      { id: 'b', kind: 'subrecipe', refId: 'broken', qty: dec(1), unit: 'pcs' },
      { id: 'c', kind: 'subrecipe', refId: 'frosting', qty: dec(0), unit: 'g' },
    );
    const r = computeCost('cake', context(ings, [cake, broken, frosting]));
    expect(r.ok && r.issues).toEqual([
      { code: 'missing_subrecipe', refId: 'ghost' },
      { code: 'subrecipe_invalid', refId: 'broken' },
    ]);
  });

  it('cycles are rejected', () => {
    const a = recipe('a', {
      lines: [{ id: '1', kind: 'subrecipe', refId: 'b', qty: dec(1), unit: 'pcs' }],
    });
    const b = recipe('b', {
      lines: [{ id: '2', kind: 'subrecipe', refId: 'a', qty: dec(1), unit: 'pcs' }],
    });
    const r = computeCost('a', context([], [a, b]));
    expect(r).toEqual({ ok: false, error: { code: 'cycle', path: ['a', 'b', 'a'] } });
    const self = recipe('s', {
      lines: [{ id: '3', kind: 'subrecipe', refId: 's', qty: dec(1), unit: 'pcs' }],
    });
    expect(computeCost('s', context([], [self])).ok).toBe(false);
  });

  it('findCycle detects a cycle before it is saved', () => {
    const a = recipe('a', {
      lines: [{ id: '1', kind: 'subrecipe', refId: 'b', qty: dec(1), unit: 'pcs' }],
    });
    const b = recipe('b');
    const c = recipe('c');
    const map = new Map<string, Recipe>([
      ['a', a],
      ['b', b],
      ['c', c],
    ]);
    expect(findCycle('b', 'a', map)).toEqual(['b', 'a', 'b']);
    expect(findCycle('b', 'b', map)).toEqual(['b', 'b']);
    expect(findCycle('a', 'c', map)).toBeUndefined();
    expect(findCycle('a', 'ghost', map)).toBeUndefined();
  });
});

describe('computeImpact', () => {
  const base = { channels: new Map(), settings: settings() };

  function product(id: string, flourGrams: number, currentPrice?: string): Recipe {
    return recipe(id, {
      lines: [line('flour', flourGrams, 'g'), line('sugar', 100, 'g')],
      currentPrice: currentPrice === undefined ? undefined : dec(currentPrice),
    });
  }

  it('changing the flour price changes the margin of three products', () => {
    const oldIngs = referenceIngredients();
    const newIngs = oldIngs.map((i) =>
      i.id === 'flour' ? { ...i, purchasePrice: dec('4.00') } : i,
    );
    const recipes = [
      product('bread', 500, '3.00'),
      product('cookies', 200, '2.00'),
      product('pie', 300, '2.50'),
      recipe('candle', { lines: [line('sugar', 10, 'g')], currentPrice: dec(5) }),
    ];

    const rows = computeImpact(oldIngs, newIngs, recipes, base);
    expect(rows.map((r) => r.recipeId)).toEqual(['bread', 'cookies', 'pie']);

    const bread = rows[0];
    expect(bread?.oldUnitCost.toString()).toBe('1.15');
    expect(bread?.newUnitCost.toString()).toBe('2.15');
    expect(bread?.oldMargin?.toFixed(4)).toBe('0.6167');
    expect(bread?.newMargin?.toFixed(4)).toBe('0.2833');
    expect(bread?.newRecommendedPrice?.toFixed(4)).toBe('3.0714');
    expect(bread?.complete).toBe(true);
  });

  it('products without a current price report null margins', () => {
    const oldIngs = referenceIngredients();
    const newIngs = oldIngs.map((i) => (i.id === 'sugar' ? { ...i, purchasePrice: dec(3) } : i));
    const rows = computeImpact(oldIngs, newIngs, [product('x', 100)], base);
    expect(rows[0]?.oldMargin).toBeNull();
    expect(rows[0]?.newMargin).toBeNull();
  });

  it('skips invalid products and reports a null price when margin + fee ≥ 100%', () => {
    const oldIngs = referenceIngredients();
    const newIngs = oldIngs.map((i) => (i.id === 'flour' ? { ...i, purchasePrice: dec(9) } : i));
    const rows = computeImpact(
      oldIngs,
      newIngs,
      [product('bad', 100, '1'), { ...product('broken', 100), yieldQty: dec(0) }],
      { channels: new Map(), settings: settings({ targetMarginPct: 100 }) },
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.newRecommendedPrice).toBeNull();
  });
});

describe('performance (TZ §10)', () => {
  it('recalculates a product with 100 lines quickly', () => {
    const ings = Array.from({ length: 100 }, (_, i) =>
      ingredient(`i${i}`, 1000, 'g', `${(i % 7) + 1}.25`, { wastePct: i % 10 }),
    );
    const big = recipe('big', {
      yieldQty: dec(24),
      lines: ings.map((i, n) => line(i.id, 10 + n, n % 3 === 0 ? 'kg' : 'g', `l${n}`)),
      activeMinutes: dec(120),
      hiddenTimePct: 15,
    });
    const ctx = context(ings, [big]);
    analyzeRecipe('big', ctx); // warm-up
    const runs = 20;
    const start = performance.now();
    for (let i = 0; i < runs; i++) analyzeRecipe('big', ctx);
    const perRun = (performance.now() - start) / runs;
    // Target is < 16 ms on a mid-range phone; CI machines are faster, so keep a margin for noise.
    expect(perRun).toBeLessThan(16);
  });
});
