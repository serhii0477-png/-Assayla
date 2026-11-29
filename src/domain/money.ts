import { Decimal, HUNDRED, type Dec } from './decimal';
import type { PriceRounding } from './types';

const digitsCache = new Map<string, number>();

/** Number of minor-unit digits for an ISO 4217 currency (USD 2, JPY 0), via Intl. */
export function currencyDigits(currency: string): number {
  const cached = digitsCache.get(currency);
  if (cached !== undefined) return cached;
  let digits: number;
  try {
    digits =
      new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2;
  } catch {
    digits = 2; // unknown code — be safe
  }
  digitsCache.set(currency, digits);
  return digits;
}

/** Final output rounding (TZ §5): ROUND_HALF_UP to the currency's digits. */
export function roundMoney(value: Dec, currency: string): Dec {
  return value.toDecimalPlaces(currencyDigits(currency), Decimal.ROUND_HALF_UP);
}

/** Fraction (0.307) → percent rounded for display (30.71). */
export function toPercent(fraction: Dec, digits = 2): Dec {
  return fraction.times(HUNDRED).toDecimalPlaces(digits, Decimal.ROUND_HALF_UP);
}

function ceilToStep(value: Dec, step: Dec): Dec {
  return value.div(step).toDecimalPlaces(0, Decimal.ROUND_CEIL).times(step);
}

/**
 * Applies the price rounding setting. Rounding only goes UP so the margin never drops below target.
 * `none` keeps the exact price (display rounding to the currency happens at output, as in the
 * TZ reference table: 55.4741… → 55.47). For currencies without minor units, `0.5` and `.99`
 * behave like `1`.
 */
export function roundPriceUp(price: Dec, mode: PriceRounding, currency: string): Dec {
  const digits = currencyDigits(currency);
  const effective: PriceRounding = digits === 0 && (mode === '0.5' || mode === '.99') ? '1' : mode;

  switch (effective) {
    case 'none':
      return price;
    case '0.5':
      return ceilToStep(price, new Decimal('0.5'));
    case '1':
      return ceilToStep(price, new Decimal(1));
    case '.99': {
      const candidate = price.floor().plus('0.99');
      return candidate.gte(price) ? candidate : candidate.plus(1);
    }
  }
}
