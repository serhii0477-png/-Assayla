import { describe, expect, it } from 'vitest';
import { dec } from './decimal';
import { context, ingredient, line, recipe } from './testing/fixtures';
import { costTrend, ingredientAsOf } from './trend';

const point = (date: string, price: number, qty?: number) => ({
  date,
  purchasePrice: dec(price),
  ...(qty ? { purchaseQty: dec(qty) } : {}),
});

describe('ingredientAsOf', () => {
  const flour = ingredient('flour', 1000, 'g', 60, {
    priceHistory: [point('2026-10-01T00:00:00Z', 40), point('2026-11-20T00:00:00Z', 60)],
  });

  it('uses the latest price on or before the date', () => {
    expect(ingredientAsOf(flour, '2026-10-30T00:00:00Z').purchasePrice?.toString()).toBe('40');
    expect(ingredientAsOf(flour, '2026-11-25T00:00:00Z').purchasePrice?.toString()).toBe('60');
  });

  it('uses the first price when the ingredient was priced later; keeps it when no history', () => {
    expect(ingredientAsOf(flour, '2026-01-01T00:00:00Z').purchasePrice?.toString()).toBe('40');
    const plain = ingredient('salt', 1000, 'g', 10);
    expect(ingredientAsOf(plain, '2026-01-01T00:00:00Z')).toBe(plain);
  });

  it('takes the package size of that time', () => {
    const butter = ingredient('butter', 200, 'g', 95, {
      priceHistory: [
        point('2026-10-01T00:00:00Z', 90, 250),
        point('2026-11-20T00:00:00Z', 95, 200),
      ],
    });
    expect(ingredientAsOf(butter, '2026-10-30T00:00:00Z').purchaseQty.toString()).toBe('250');
  });
});

describe('costTrend', () => {
  it('flour 40 → 60 per kg: cake +25%, cookies unchanged; average and top', () => {
    const flour = ingredient('flour', 1000, 'g', 60, {
      priceHistory: [point('2026-10-01T00:00:00Z', 40), point('2026-11-20T00:00:00Z', 60)],
    });
    const sugar = ingredient('sugar', 1000, 'g', 40, {
      priceHistory: [point('2026-10-01T00:00:00Z', 40)],
    });
    // cake: 1 kg flour (40 → 60) + 1 kg sugar (40) = 80 → 100 → +25%
    const cake = recipe('cake', { lines: [line('flour', 1000, 'g'), line('sugar', 1000, 'g')] });
    const cookies = recipe('cookies', { lines: [line('sugar', 500, 'g')] });
    const trend = costTrend(context([flour, sugar], [cake, cookies]), '2026-10-30T00:00:00Z');
    const byId = Object.fromEntries(trend.products.map((p) => [p.recipeId, p.change.toString()]));
    expect(byId).toEqual({ cake: '0.25', cookies: '0' });
    expect(trend.average.toString()).toBe('0.125');
    expect(trend.top?.recipeId).toBe('cake');
  });

  it('no computable products → average 0 and no top', () => {
    const empty = recipe('empty');
    const trend = costTrend(context([], [empty]), '2026-10-30T00:00:00Z');
    expect(trend.products).toEqual([]);
    expect(trend.average.isZero()).toBe(true);
    expect(trend.top).toBeUndefined();
  });
});
