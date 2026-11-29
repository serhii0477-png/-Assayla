import { FALLBACK_LANGUAGE, isLanguage, type Language } from '../config';
import type { ChannelPreset, ChannelRecord, SettingsRecord } from './schema';

const EURO_REGIONS = new Set([
  'AT',
  'BE',
  'CY',
  'DE',
  'EE',
  'ES',
  'FI',
  'FR',
  'GR',
  'HR',
  'IE',
  'IT',
  'LT',
  'LU',
  'LV',
  'MT',
  'NL',
  'PT',
  'SI',
  'SK',
]);

const REGION_CURRENCY: Record<string, string> = {
  UA: 'UAH',
  PL: 'PLN',
  US: 'USD',
  GB: 'GBP',
  CA: 'CAD',
  AU: 'AUD',
  CZ: 'CZK',
  RO: 'RON',
  HU: 'HUF',
  SE: 'SEK',
  DK: 'DKK',
  NO: 'NOK',
  CH: 'CHF',
  MD: 'MDL',
  MX: 'MXN',
  AR: 'ARS',
  CO: 'COP',
  CL: 'CLP',
  PE: 'PEN',
  KZ: 'KZT',
  GE: 'GEL',
  RU: 'RUB',
  BY: 'BYN',
};

const LANGUAGE_CURRENCY: Record<string, string> = { uk: 'UAH', pl: 'PLN', de: 'EUR', es: 'EUR' };

function parseLocale(locale: string): { language: string; region: string | undefined } {
  try {
    const l = new Intl.Locale(locale);
    return { language: l.language, region: l.region };
  } catch {
    return { language: 'en', region: undefined };
  }
}

/** Currency, unit system and language guessed from the device locale (TZ §6 "Welcome"). */
export function localeDefaults(locale: string): {
  currency: string;
  unitSystem: SettingsRecord['unitSystem'];
  cupMl: string;
  language: Language;
} {
  const { language, region } = parseLocale(locale);
  const currency =
    (region && (EURO_REGIONS.has(region) ? 'EUR' : REGION_CURRENCY[region])) ??
    LANGUAGE_CURRENCY[language] ??
    'USD';
  const unitSystem = region === 'US' ? 'us' : region === 'GB' ? 'uk' : 'metric';
  return {
    currency,
    unitSystem,
    cupMl: unitSystem === 'us' ? '240' : '250', // TZ §4: 250 metric, 240 US
    language: isLanguage(language) ? language : FALLBACK_LANGUAGE,
  };
}

export function defaultSettings(locale: string, now = new Date().toISOString()): SettingsRecord {
  const d = localeDefaults(locale);
  return {
    id: 'app',
    currency: d.currency,
    locale,
    language: d.language,
    unitSystem: d.unitSystem,
    cupMl: d.cupMl,
    hourlyRate: '0', // asked in onboarding ("Your time")
    targetMarginPct: 30,
    defaultHiddenTimePct: 15,
    defaultUtilitiesPerBatch: '0',
    taxEnabled: false,
    taxRatePct: 0,
    pricesIncludeTax: true,
    priceRounding: 'none',
    theme: 'system',
    brand: {},
    onboardingDone: false,
    firstLaunchAt: now,
    analyticsConsent: 'unknown',
    proEntitlement: { active: false },
    updatedAt: now,
  };
}

export const CHANNEL_PRESETS: readonly ChannelPreset[] = ['direct', 'marketplace', 'delivery'];

/** Three brand-free presets; the user enters the fees (TZ §4). Names are shown via i18n. */
export function presetChannels(now = new Date().toISOString()): ChannelRecord[] {
  return CHANNEL_PRESETS.map((presetKey) => ({
    id: `preset-${presetKey}`,
    name: '',
    presetKey,
    feePct: 0,
    feeFixed: '0',
    createdAt: now,
    updatedAt: now,
  }));
}
