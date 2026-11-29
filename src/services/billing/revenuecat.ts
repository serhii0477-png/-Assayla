import { BILLING, FEATURE_FLAGS } from '../../config';
import type { BillingService, Offer, PlanId, PurchaseResult } from './types';

import type * as RevenueCat from '@revenuecat/purchases-capacitor';

type PurchasesModule = typeof RevenueCat;
type Pkg = Awaited<
  ReturnType<PurchasesModule['Purchases']['getOfferings']>
>['current'] extends infer O
  ? O extends { availablePackages: (infer P)[] }
    ? P
    : never
  : never;

const PLANS: PlanId[] = ['pro_yearly', 'pro_monthly', 'pro_lifetime'];

function periodOf(planId: PlanId): Offer['period'] {
  return planId === 'pro_monthly' ? 'month' : planId === 'pro_yearly' ? 'year' : 'lifetime';
}

function trialDays(pkg: Pkg): number | undefined {
  const intro = pkg.product.introPrice;
  if (!intro || intro.price !== 0) return undefined;
  const unitDays: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
  return (unitDays[intro.periodUnit] ?? 1) * intro.periodNumberOfUnits;
}

/**
 * Google Play Billing through RevenueCat (Android only; TZ §8). Entitlement id `pro`.
 * The plugin is imported lazily so the web build never loads it.
 */
export class RevenueCatBilling implements BillingService {
  readonly kind = 'revenuecat' as const;
  private mod: PurchasesModule | undefined;
  private pro: boolean | undefined;
  private packages = new Map<PlanId, Pkg>();
  private listeners = new Set<(isPro: boolean) => void>();

  constructor(private readonly apiKey: string) {}

  private update(isPro: boolean) {
    this.pro = isPro;
    this.listeners.forEach((l) => l(isPro));
  }

  private activeFrom(info: { entitlements: { active: Record<string, unknown> } }): boolean {
    return BILLING.entitlement in info.entitlements.active;
  }

  async init(): Promise<void> {
    this.mod = await import('@revenuecat/purchases-capacitor');
    const { Purchases } = this.mod;
    await Purchases.configure({ apiKey: this.apiKey });
    await Purchases.addCustomerInfoUpdateListener((info) => this.update(this.activeFrom(info)));
    try {
      const { customerInfo } = await Purchases.getCustomerInfo();
      this.update(this.activeFrom(customerInfo));
    } catch {
      this.pro = undefined; // offline: the cached status is used (7 days)
    }
  }

  async getOffers(): Promise<Offer[]> {
    if (!this.mod) return [];
    const offerings = await this.mod.Purchases.getOfferings();
    const offers: Offer[] = [];
    for (const pkg of offerings.current?.availablePackages ?? []) {
      const planId = PLANS.find((p) => pkg.product.identifier.startsWith(p));
      if (!planId || (planId === 'pro_lifetime' && !FEATURE_FLAGS.proLifetime)) continue;
      this.packages.set(planId, pkg);
      offers.push({
        planId,
        priceString: pkg.product.priceString,
        period: periodOf(planId),
        trialDays: trialDays(pkg),
      });
    }
    return offers.sort((a, b) => PLANS.indexOf(a.planId) - PLANS.indexOf(b.planId));
  }

  async purchase(planId: PlanId): Promise<PurchaseResult> {
    const pkg = this.packages.get(planId);
    if (!this.mod || !pkg) return { status: 'error', message: 'offer_unavailable' };
    try {
      const { customerInfo } = await this.mod.Purchases.purchasePackage({ aPackage: pkg });
      const active = this.activeFrom(customerInfo);
      this.update(active);
      return active
        ? { status: 'purchased', isPro: true }
        : { status: 'error', message: 'not_active' };
    } catch (e) {
      if ((e as { userCancelled?: boolean }).userCancelled) return { status: 'cancelled' };
      return { status: 'error', message: e instanceof Error ? e.message : 'purchase_failed' };
    }
  }

  async restore(): Promise<boolean> {
    if (!this.mod) return false;
    const { customerInfo } = await this.mod.Purchases.restorePurchases();
    const active = this.activeFrom(customerInfo);
    this.update(active);
    return active;
  }

  isPro(): boolean | undefined {
    return this.pro;
  }

  subscribe(listener: (isPro: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
