import { FEATURE_FLAGS } from '../../config';
import type { BillingService, Offer, PlanId, PurchaseResult } from './types';

/**
 * Development / web demo billing (TZ §8): no real payments. Prices below are DEMO labels for the
 * paywall layout only — real prices always come from Google Play offers.
 */
export class MockBilling implements BillingService {
  readonly kind = 'mock' as const;
  private pro: boolean;
  private listeners = new Set<(isPro: boolean) => void>();

  constructor(initialPro = false) {
    this.pro = initialPro;
  }

  init(): Promise<void> {
    return Promise.resolve();
  }

  getOffers(): Promise<Offer[]> {
    const offers: Offer[] = [
      { planId: 'pro_yearly', priceString: 'DEMO 29.99 / year', period: 'year', trialDays: 7 },
      { planId: 'pro_monthly', priceString: 'DEMO 4.99 / month', period: 'month' },
    ];
    if (FEATURE_FLAGS.proLifetime) {
      offers.push({ planId: 'pro_lifetime', priceString: 'DEMO 79.99', period: 'lifetime' });
    }
    return Promise.resolve(offers);
  }

  purchase(_planId: PlanId): Promise<PurchaseResult> {
    this.set(true);
    return Promise.resolve({ status: 'purchased', isPro: true });
  }

  restore(): Promise<boolean> {
    return Promise.resolve(this.pro);
  }

  isPro(): boolean {
    return this.pro;
  }

  /** Hidden debug switch in Settings (mock only). */
  set(isPro: boolean): void {
    this.pro = isPro;
    this.listeners.forEach((l) => l(isPro));
  }

  subscribe(listener: (isPro: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
