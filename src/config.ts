/**
 * Single source of app-wide constants.
 * App name and applicationId live in `app-id.ts` (also read by capacitor.config.ts and Gradle).
 */
export { APP_NAME, APPLICATION_ID } from './app-id';

/** From package.json (injected by Vite). */
export const APP_VERSION: string = __APP_VERSION__;

export const SUPPORTED_LANGUAGES = ['en', 'uk', 'ru', 'pl', 'de', 'es'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const FALLBACK_LANGUAGE: Language = 'en';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** Limits of the free tier (TZ §8). The basic calculation is never limited. */
export const FREE_LIMITS = {
  products: 3,
  channelsPerProduct: 1,
} as const;

/** One-time soft Pro offer after this many saved results (TZ §8 trigger 4). */
export const SOFT_OFFER_AFTER_RESULTS = 3;

export const BILLING = {
  entitlement: 'pro',
  products: {
    monthly: 'pro_monthly',
    yearly: 'pro_yearly',
    lifetime: 'pro_lifetime',
  },
  /** Last known Pro status is trusted offline for this many days. */
  offlineCacheDays: 7,
} as const;

export const FEATURE_FLAGS = {
  /** One-time `pro_lifetime` purchase — owner decides whether to enable it. */
  proLifetime: false,
} as const;

/** Legal pages (published by the owner, TZ §12). */
export const LINKS = {
  terms: 'https://assayla.app/terms',
  privacy: 'https://assayla.app/privacy',
} as const;

/** Keys come from the environment at build time; never commit real values. */
export const KEYS = {
  revenueCatAndroid: import.meta.env.VITE_REVENUECAT_ANDROID_KEY ?? '',
} as const;
