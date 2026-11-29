import { Capacitor } from '@capacitor/core';
import { BILLING, KEYS } from '../../config';
import { getDb, repositories, type SettingsRecord } from '../../data';
import { MockBilling } from './mock';
import { RevenueCatBilling } from './revenuecat';
import type { BillingService } from './types';

export type { BillingService, Offer, PlanId, PurchaseResult } from './types';
export { MockBilling } from './mock';

const DAY = 86_400_000;

/**
 * Pro status the app trusts: the cached entitlement, valid for 7 days without a store check
 * (TZ §8: "the last known Pro status is cached for up to 7 days offline").
 */
export function isProActive(
  entitlement: SettingsRecord['proEntitlement'] | undefined,
  now: number = Date.now(),
): boolean {
  if (!entitlement?.active) return false;
  if (!entitlement.checkedAt) return false;
  return now - Date.parse(entitlement.checkedAt) <= BILLING.offlineCacheDays * DAY;
}

let service: BillingService | undefined;

export function getBilling(): BillingService {
  if (!service) {
    service =
      Capacitor.isNativePlatform() && KEYS.revenueCatAndroid
        ? new RevenueCatBilling(KEYS.revenueCatAndroid)
        : new MockBilling();
  }
  return service;
}

/** For tests. */
export function setBillingForTests(next: BillingService | undefined): void {
  service = next;
}

/** Writes what the store says into Settings (the offline cache). */
async function remember(isPro: boolean): Promise<void> {
  await repositories(getDb()).settings.update({
    proEntitlement: { active: isPro, checkedAt: new Date().toISOString() },
  });
}

/**
 * Starts billing and keeps the cached entitlement in sync. Never blocks the app: the whole app
 * works offline; only purchase and restore need the network.
 */
export async function initBilling(): Promise<void> {
  const billing = getBilling();
  if (billing instanceof MockBilling) {
    // Mock keeps its state in Settings so the demo survives reloads.
    const settings = await getDb().settings.get('app');
    billing.set(isProActive(settings?.proEntitlement));
  }
  billing.subscribe((isPro) => void remember(isPro));
  try {
    await billing.init();
    const known = billing.isPro();
    if (known !== undefined) await remember(known);
  } catch (error) {
    console.warn('Billing unavailable', error);
  }
}
