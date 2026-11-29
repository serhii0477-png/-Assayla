/**
 * Single source of app-wide constants.
 * `APPLICATION_ID` cannot be changed after the first Google Play upload — keep it only here
 * (capacitor.config.ts will import it in M8).
 */
export const APP_NAME = 'Assayla';

/** From package.json (injected by Vite). */
export const APP_VERSION: string = __APP_VERSION__;

/** Placeholder until the owner confirms it (see docs/DECISIONS.md). */
export const APPLICATION_ID = 'com.assayla.app';

export const SUPPORTED_LANGUAGES = ['en', 'uk'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const FALLBACK_LANGUAGE: Language = 'en';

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
