import { roundMoney, toPercent, type Dec } from '../domain';

/**
 * Display formatting only (TZ §9: Intl, digits per currency). Values arrive already computed by
 * `domain`; rounding to the currency happens in `roundMoney` (ROUND_HALF_UP) and Intl receives an
 * exact decimal string, so no float ever touches money.
 */

const FORMAT_LOCALES: Record<string, string> = {
  en: 'en-US',
  uk: 'uk-UA',
  ru: 'ru-RU',
  pl: 'pl-PL',
  de: 'de-DE',
  es: 'es-ES',
};

/** Locale for number formatting: the device locale if it matches the UI language. */
export function formatLocale(language: string, deviceLocale: string | undefined): string {
  if (deviceLocale?.toLowerCase().startsWith(language)) return deviceLocale;
  return FORMAT_LOCALES[language] ?? 'en-US';
}

type DecString = `${number}`;
const asString = (d: Dec) => d.toFixed() as DecString;

export function formatMoney(value: Dec, currency: string, locale: string): string {
  const rounded = roundMoney(value, currency);
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(asString(rounded));
  } catch {
    return `${rounded.toFixed()} ${currency}`;
  }
}

/** Money for animation frames (approximate, display-only). */
export function formatMoneyNumber(value: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

/** Fraction → whole percent without spaces ("31%") for tight badges; give the exact value as a label. */
export function formatWholePercent(fraction: Dec, locale: string): string {
  const pct = toPercent(fraction, 0);
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(asString(pct)) + '%';
}

/** Fraction (0.3071) → "30.71%" / "30,71 %". */
export function formatPercent(fraction: Dec, locale: string): string {
  const pct = toPercent(fraction, 1);
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(asString(pct)) + '%';
}

export function formatQty(value: Dec, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(
    asString(value.toDecimalPlaces(3)),
  );
}

export function currencySymbol(currency: string, locale: string): string {
  try {
    const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? currency;
  } catch {
    return currency;
  }
}

/** All ISO 4217 codes the runtime knows, with localized names. */
export function currencyOptions(locale: string): { code: string; name: string }[] {
  const codes =
    typeof Intl.supportedValuesOf === 'function'
      ? Intl.supportedValuesOf('currency')
      : ['UAH', 'USD', 'EUR', 'PLN', 'GBP'];
  let names: Intl.DisplayNames | undefined;
  try {
    names = new Intl.DisplayNames([locale], { type: 'currency' });
  } catch {
    names = undefined;
  }
  return codes.map((code) => ({ code, name: names?.of(code) ?? code }));
}
