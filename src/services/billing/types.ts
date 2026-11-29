/** Product ids in the store (TZ §8). Prices always come from the store, never from code. */
export type PlanId = 'pro_monthly' | 'pro_yearly' | 'pro_lifetime';

export interface Offer {
  planId: PlanId;
  /** Localised price from the store, e.g. "₴199.99" or "$29.99". */
  priceString: string;
  period: 'month' | 'year' | 'lifetime';
  /** Free trial length, if the store offers one. */
  trialDays?: number | undefined;
}

export type PurchaseResult =
  | { status: 'purchased'; isPro: true }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

/**
 * Billing abstraction (TZ §8): MockBilling (dev, web demo) and RevenueCat (Android, Google Play
 * Billing only — no external payment links).
 */
export interface BillingService {
  /** "mock" shows the demo banner on the paywall. */
  readonly kind: 'mock' | 'revenuecat';
  init(): Promise<void>;
  getOffers(): Promise<Offer[]>;
  purchase(planId: PlanId): Promise<PurchaseResult>;
  /** Returns whether Pro is active after restoring. */
  restore(): Promise<boolean>;
  /** Current entitlement as known by the store SDK (undefined = unknown, e.g. offline). */
  isPro(): boolean | undefined;
  /** Called whenever the entitlement changes. */
  subscribe(listener: (isPro: boolean) => void): () => void;
}
