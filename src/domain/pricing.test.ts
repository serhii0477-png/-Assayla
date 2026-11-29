// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { dec } from './decimal';
import { currencyDigits, roundMoney, roundPriceUp, toPercent } from './money';
import {
  channelFees,
  evaluatePrice,
  marginStatus,
  recommendPrice,
  taxFactor,
  type PricingInput,
} from './pricing';

function input(extra: Partial<PricingInput> = {}): PricingInput {
  return {
    unitCost: dec('31.875'),
    laborPerUnit: dec('22.5'),
    hoursPerUnit: dec('1.5'),
    targetMargin: dec('0.3'),
    hourlyRate: dec(15),
    feePct: dec(0),
    feeFixed: dec(0),
    settings: {
      currency: 'USD',
      taxEnabled: false,
      taxRatePct: 0,
      pricesIncludeTax: false,
      priceRounding: 'none',
    },
    ...extra,
  };
}

describe('money', () => {
  it('uses currency digits from Intl', () => {
    expect(currencyDigits('USD')).toBe(2);
    expect(currencyDigits('UAH')).toBe(2);
    expect(currencyDigits('JPY')).toBe(0);
    expect(currencyDigits('???')).toBe(2);
  });

  it('rounds half up at output', () => {
    expect(roundMoney(dec('31.875'), 'USD').toString()).toBe('31.88');
    expect(roundMoney(dec('2.345'), 'EUR').toString()).toBe('2.35');
    expect(roundMoney(dec('1234.5'), 'JPY').toString()).toBe('1235');
  });

  it('converts fractions to percent', () => {
    expect(toPercent(dec('0.30706521')).toString()).toBe('30.71');
    expect(toPercent(dec('-0.0625')).toString()).toBe('-6.25');
  });

  it.each([
    ['45.5357', 'none', '45.5357'],
    ['45.5357', '0.5', '46'],
    ['45.2', '0.5', '45.5'],
    ['45.5', '0.5', '45.5'],
    ['45.01', '1', '46'],
    ['45', '1', '45'],
    ['45.5357', '.99', '45.99'],
    ['45.995', '.99', '46.99'],
    ['45.99', '.99', '45.99'],
  ] as const)('rounds %s with %s up to %s', (price, mode, expected) => {
    expect(roundPriceUp(dec(price), mode, 'USD').toString()).toBe(expected);
  });

  it('treats 0.5 and .99 as 1 for currencies without minor units', () => {
    expect(roundPriceUp(dec('1200.2'), '.99', 'JPY').toString()).toBe('1201');
    expect(roundPriceUp(dec('1200.2'), '0.5', 'JPY').toString()).toBe('1201');
  });
});

describe('pricing', () => {
  it('rejects margin + fee ≥ 100%', () => {
    expect(recommendPrice(input({ targetMargin: dec('0.7'), feePct: dec('0.3') }))).toEqual({
      ok: false,
      error: { code: 'margin_fee_too_high' },
    });
  });

  it('status: loss < 0 ≤ caution < target ≤ good', () => {
    const target = dec('0.3');
    expect(marginStatus(dec('-0.01'), target)).toBe('loss');
    expect(marginStatus(dec(0), target)).toBe('caution');
    expect(marginStatus(dec('0.2999'), target)).toBe('caution');
    expect(marginStatus(dec('0.3'), target)).toBe('good');
    expect(marginStatus(dec('0.29999999999999999999'), target)).toBe('good'); // precision noise
    expect(marginStatus(null, target)).toBe('loss');
  });

  it('handles zero price and zero time without dividing by zero', () => {
    const e = evaluatePrice(dec(0), input({ hoursPerUnit: dec(0) }));
    expect(e.margin).toBeNull();
    expect(e.hourlyPay).toBeNull();
    expect(e.status).toBe('loss');
    expect(e.hourlyBelowRate).toBe(false);
  });

  it('markup is profit / cost and larger than margin', () => {
    const e = evaluatePrice(dec(46), input());
    expect(e.markup?.toFixed(4)).toBe('0.4431');
    expect(e.margin && e.markup && e.markup.gt(e.margin)).toBe(true);
    expect(evaluatePrice(dec(10), input({ unitCost: dec(0) })).markup).toBeNull();
  });

  it('tax included: customer price = S × (1 + rate); margins on S', () => {
    const settings = {
      ...input().settings,
      taxEnabled: true,
      taxRatePct: 20,
      pricesIncludeTax: true,
    };
    const r = recommendPrice(input({ settings }));
    if (!r.ok) throw new Error('expected a price');
    expect(roundMoney(r.value.customerPrice, 'USD').toString()).toBe('54.64');
    expect(r.value.evaluation.netPrice.toFixed(4)).toBe('45.5357');
    expect(r.value.evaluation.margin && toPercent(r.value.evaluation.margin).toString()).toBe('30');
  });

  it('tax enabled but not included: customer price equals S', () => {
    const settings = { ...input().settings, taxEnabled: true, taxRatePct: 20 };
    expect(taxFactor(settings).toString()).toBe('1');
  });

  it('rounding applies to the tax-inclusive price, margin stays ≥ target', () => {
    const settings = {
      ...input().settings,
      taxEnabled: true,
      taxRatePct: 20,
      pricesIncludeTax: true,
      priceRounding: '1' as const,
    };
    const r = recommendPrice(input({ settings }));
    if (!r.ok) throw new Error('expected a price');
    expect(r.value.customerPrice.toString()).toBe('55');
    expect(r.value.evaluation.status).toBe('good');
  });

  it('channel fees: none for no channel, percent → fraction', () => {
    expect(channelFees(undefined).feePct.toString()).toBe('0');
    const f = channelFees({ id: 'd', name: 'Delivery', feePct: 25, feeFixed: dec('0.5') });
    expect(f.feePct.toString()).toBe('0.25');
    expect(f.feeFixed.toString()).toBe('0.5');
  });
});
