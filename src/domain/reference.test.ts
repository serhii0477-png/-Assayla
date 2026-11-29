// @vitest-environment node
/**
 * Mandatory reference example from TZ §5 — every row of the expected-results table.
 * Results must match to the cent.
 */
import { describe, expect, it } from 'vitest';
import { analyzeRecipe, type RecipeAnalysis } from './analyze';
import { computeCost } from './cost';
import { dec } from './decimal';
import { roundMoney, toPercent } from './money';
import { evaluatePrice, recommendPrice } from './pricing';
import { convert, toBase } from './units';
import { ingredientLineCost } from './cost';
import {
  ingredient,
  referenceCake,
  referenceContext,
  referenceIngredients,
} from './testing/fixtures';

function analyze(...args: Parameters<typeof referenceContext>): RecipeAnalysis {
  const r = analyzeRecipe('cake', referenceContext(...args));
  if (!r.ok) throw new Error(`analysis failed: ${r.error.code}`);
  return r;
}

const money = (v: ReturnType<typeof dec>) => roundMoney(v, 'USD').toFixed(2);

describe('TZ §5 reference: chocolate cake', () => {
  it('line costs: flour 0.600, sugar 0.375, butter 3.000, eggs 1.200, cocoa 2.000', () => {
    const r = analyze();
    const costs = r.cost.lineCosts.map((l) => l.cost?.toFixed(3));
    expect(costs).toEqual(['0.600', '0.375', '3.000', '1.200', '2.000']);
  });

  it('ingredients total 7.175', () => {
    expect(analyze().cost.ingredientsCost.toString()).toBe('7.175');
  });

  it('unit cost 31.875 = 7.175 + 1.20 + 22.50 + 1.00', () => {
    const { cost } = analyze();
    expect(cost.packagingBatch.toString()).toBe('1.2');
    expect(cost.laborCost.toString()).toBe('22.5');
    expect(cost.utilities.toString()).toBe('1');
    expect(cost.unitCost.toString()).toBe('31.875');
    expect(analyze().complete).toBe(true);
  });

  it('price at 30% margin, no fee: 45.54 (exactly 45.5357…)', () => {
    const r = analyze();
    expect(r.recommended.ok).toBe(true);
    if (!r.recommended.ok) return;
    expect(r.recommended.value.exactNetPrice.toFixed(4)).toBe('45.5357');
    expect(money(r.recommended.value.customerPrice)).toBe('45.54');
    expect(r.recommended.value.evaluation.status).toBe('good');
  });

  it('same price rounded up to 1: 46.00, actual margin 30.71%', () => {
    const r = analyze(referenceCake(), { priceRounding: '1' });
    if (!r.recommended.ok) throw new Error('expected a price');
    const { customerPrice, evaluation } = r.recommended.value;
    expect(money(customerPrice)).toBe('46.00');
    expect(evaluation.margin && toPercent(evaluation.margin).toFixed(2)).toBe('30.71');
  });

  it('price at 30% margin with 12% + 0.30 fee: 55.47 (exactly 55.4741…)', () => {
    const channel = { id: 'mp', name: 'Marketplace', feePct: 12, feeFixed: dec('0.30') };
    const r = analyze(referenceCake({ channelId: 'mp' }), {}, [channel]);
    if (!r.recommended.ok) throw new Error('expected a price');
    expect(r.recommended.value.exactNetPrice.toFixed(4)).toBe('55.4741');
    expect(money(r.recommended.value.customerPrice)).toBe('55.47');
  });

  it('price 30.00 without fee: profit −1.875, margin −6.25%, 13.75 per hour, "losing money"', () => {
    const r = analyze(referenceCake({ currentPrice: dec('30.00') }));
    const cur = r.current;
    expect(cur).toBeDefined();
    if (!cur) return;
    expect(cur.profit.toString()).toBe('-1.875');
    expect(cur.margin && toPercent(cur.margin).toFixed(2)).toBe('-6.25');
    expect(cur.hourlyPay?.toFixed(2)).toBe('13.75');
    expect(cur.status).toBe('loss');
    expect(cur.hourlyBelowRate).toBe(true);
  });

  it('real hourly pay at 45.5357…: 24.11', () => {
    const r = analyze();
    if (!r.recommended.ok) throw new Error('expected a price');
    const atExact = evaluatePrice(r.recommended.value.exactNetPrice, r.pricing);
    expect(atExact.hourlyPay && money(atExact.hourlyPay)).toBe('24.11');
    expect(atExact.hourlyBelowRate).toBe(false);
    expect(atExact.status).toBe('good');
  });

  it('hidden time 15% (103.5 min): unit cost 35.25, price 50.36', () => {
    const r = analyze(referenceCake({ hiddenTimePct: 15 }));
    expect(r.cost.laborMinutes.toString()).toBe('103.5');
    expect(r.cost.unitCost.toString()).toBe('35.25');
    if (!r.recommended.ok) throw new Error('expected a price');
    expect(money(r.recommended.value.customerPrice)).toBe('50.36');
  });

  it('10% waste on butter: line cost 3.3333…', () => {
    const butter = ingredient('butter', 200, 'g', '3.00', { wastePct: 10 });
    const r = ingredientLineCost({ qty: dec(200), unit: 'g' }, butter, dec(240));
    expect(r.ok && r.cost.toFixed(4)).toBe('3.3333');
  });

  it('2 cups of flour, density 0.53 g/ml: 254.4 g (cup 240) / 265 g (cup 250)', () => {
    const flour = referenceIngredients()[0];
    const us = convert(dec(2), 'cup', 'g', dec(240), flour);
    const metric = convert(dec(2), 'cup', 'g', dec(250), flour);
    expect(us.ok && us.value.toString()).toBe('254.4');
    expect(metric.ok && metric.value.toString()).toBe('265');
  });

  it('1 lb and 1 oz in grams: 453.592 / 28.3495', () => {
    expect(toBase(dec(1), 'lb', dec(240)).toString()).toBe('453.592');
    expect(toBase(dec(1), 'oz', dec(240)).toString()).toBe('28.3495');
  });

  it('recommendPrice and computeCost agree with analyzeRecipe', () => {
    const ctx = referenceContext();
    const cost = computeCost('cake', ctx);
    const r = analyze();
    expect(cost.ok && cost.cost.unitCost.eq(r.cost.unitCost)).toBe(true);
    const again = recommendPrice(r.pricing);
    expect(again.ok && again.value.exactNetPrice.toString()).toBe('45.535714285714285714');
    // 20 significant digits of internal precision (TZ §5).
    expect(again.ok && again.value.exactNetPrice.precision()).toBe(20);
  });
});
