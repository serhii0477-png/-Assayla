import { describe, expect, it } from 'vitest';
import { dec } from './decimal';
import { ingredientsWeightPerUnit, portionPrices } from './portions';
import { context, ingredient, line, recipe } from './testing/fixtures';
import type { RecipeLine } from './types';

describe('portionPrices', () => {
  it('cake 1.2 kg for 1020 → 850 per kg; 12 slices → 85 per slice', () => {
    const p = portionPrices(dec(1020), dec(1200), 12);
    expect(p.perKg?.toString()).toBe('850');
    expect(p.perPortion?.toString()).toBe('85');
  });

  it('keeps exact decimals (rounding happens on display)', () => {
    const p = portionPrices(dec(100), dec(750), 3);
    expect(p.perKg?.toFixed(4)).toBe('133.3333');
    expect(p.perPortion?.toFixed(4)).toBe('33.3333');
  });

  it('no weight or portions → nothing; zero/negative weight is ignored', () => {
    expect(portionPrices(dec(10), undefined, undefined)).toEqual({
      perKg: undefined,
      perPortion: undefined,
    });
    expect(portionPrices(dec(10), dec(0), 0).perKg).toBeUndefined();
    expect(portionPrices(dec(10), dec(0), 0).perPortion).toBeUndefined();
  });
});

describe('ingredientsWeightPerUnit', () => {
  const flour = ingredient('flour', 1000, 'g', 48, { densityGPerMl: dec('0.528') });
  const eggs = ingredient('eggs', 10, 'pcs', 65, { gramsPerPiece: dec(50) });
  const milk = ingredient('milk', 1000, 'ml', 40, { densityGPerMl: dec('1.031') });
  const noDensity = ingredient('wax', 1000, 'g', 400);

  it('sums grams of all ingredient lines (pieces and millilitres converted) ÷ yield', () => {
    const r = recipe('cake', {
      yieldQty: dec(2),
      lines: [line('flour', 300, 'g'), line('eggs', 4, 'pcs'), line('milk', 200, 'ml')],
    });
    // 300 + 4×50 + 200×1.031 = 706.2 g per batch → 353.1 g per item
    expect(ingredientsWeightPerUnit(r, context([flour, eggs, milk], [r]))?.toString()).toBe(
      '353.1',
    );
  });

  it('ignores money-only custom lines', () => {
    const custom: RecipeLine = { id: 'c', kind: 'custom', label: 'decor', cost: dec(5) };
    const r = recipe('r', { lines: [line('flour', 500, 'g'), custom] });
    expect(ingredientsWeightPerUnit(r, context([flour], [r]))?.toString()).toBe('500');
  });

  it('unknown when a line cannot be weighed, is a sub-recipe, or there are no lines', () => {
    const cups = recipe('a', { lines: [line('wax', 1, 'cup')] });
    expect(ingredientsWeightPerUnit(cups, context([noDensity], [cups]))).toBeUndefined();
    const sub: RecipeLine = { id: 's', kind: 'subrecipe', refId: 'x', qty: dec(1), unit: 'pcs' };
    const withSub = recipe('b', { lines: [line('flour', 100, 'g'), sub] });
    expect(ingredientsWeightPerUnit(withSub, context([flour], [withSub]))).toBeUndefined();
    const empty = recipe('c');
    expect(ingredientsWeightPerUnit(empty, context([], [empty]))).toBeUndefined();
    const missing = recipe('d', { lines: [line('gone', 100, 'g')] });
    expect(ingredientsWeightPerUnit(missing, context([], [missing]))).toBeUndefined();
  });
});
