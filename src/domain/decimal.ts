import DecimalBase from 'decimal.js';

/**
 * Isolated Decimal constructor for all money and quantity math (TZ §5):
 * 20 significant digits internally, ROUND_HALF_UP. A clone keeps this config
 * independent from any other decimal.js user in the bundle.
 */
export const Decimal = DecimalBase.clone({
  precision: 20,
  rounding: DecimalBase.ROUND_HALF_UP,
  toExpNeg: -21,
  toExpPos: 21,
});

export type Dec = DecimalBase;
export type DecValue = DecimalBase.Value;

export const ZERO = new Decimal(0);
export const ONE = new Decimal(1);
export const HUNDRED = new Decimal(100);

export function dec(value: DecValue): Dec {
  return new Decimal(value);
}

/** Percent (e.g. 30) → fraction (0.3). */
export function pct(value: DecValue): Dec {
  return new Decimal(value).div(HUNDRED);
}

export function sum(values: readonly Dec[]): Dec {
  return values.reduce<Dec>((acc, v) => acc.plus(v), ZERO);
}

export function clamp(value: Dec, min: DecValue, max: DecValue): Dec {
  return Decimal.min(Decimal.max(value, min), max);
}

/**
 * Parses a number typed by a person: accepts comma or dot as the decimal separator
 * and ignores spaces used as thousands separators (`\s` also matches NBSP and narrow NBSP).
 * Returns undefined if the text is not a number.
 */
export function parseUserNumber(input: string): Dec | undefined {
  const cleaned = input.replace(/\s/g, '').replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return undefined;
  return new Decimal(cleaned);
}
