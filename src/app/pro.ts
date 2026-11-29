import { useSyncExternalStore } from 'react';
import { isProActive } from '../services/billing';
import { useSettings } from './hooks';

/** Why the paywall was shown (analytics `paywall_viewed { trigger }`, TZ §8). */
export type PaywallTrigger =
  | 'product_limit'
  | 'card_no_mark'
  | 'card_pdf'
  | 'card_logo'
  | 'price_list'
  | 'subrecipes'
  | 'channel_compare'
  | 'price_history'
  | 'soft_offer'
  | 'settings';

let current: PaywallTrigger | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openPaywall(trigger: PaywallTrigger): void {
  current = trigger;
  emit();
}

export function closePaywall(): void {
  current = null;
  emit();
}

export function usePaywallTrigger(): PaywallTrigger | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

/** Pro as the app trusts it (cached entitlement, ≤ 7 days old). */
export function useIsPro(): boolean {
  const settings = useSettings();
  return isProActive(settings?.proEntitlement);
}

/**
 * Gate for Pro-only actions: returns true when allowed; otherwise opens the paywall.
 * The basic calculation is never gated (TZ §2 principle 6).
 */
export function useProGate(): (trigger: PaywallTrigger) => boolean {
  const isPro = useIsPro();
  return (trigger) => {
    if (isPro) return true;
    openPaywall(trigger);
    return false;
  };
}
