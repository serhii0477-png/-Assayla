/**
 * Analytics abstraction (TZ §3, §12). Events never contain product names, prices or texts.
 * v1 web/dev: no-op (debug log in dev). Android (M8): Firebase, enabled only after consent in the EU.
 */
export type AnalyticsEvent =
  | { name: 'onboarding_completed' }
  | { name: 'template_selected'; template: string }
  | { name: 'first_result_seen'; seconds: number }
  | { name: 'product_saved' }
  | { name: 'ingredient_price_updated' }
  | { name: 'impact_sheet_opened' }
  | { name: 'share_card_exported'; format: 'png' | 'pdf' }
  | { name: 'paywall_viewed'; trigger: string }
  | { name: 'trial_started' }
  | { name: 'purchase_completed'; plan: string }
  | { name: 'restore_completed' }
  | { name: 'suggestions_added'; count: number };

export interface Analytics {
  track(event: AnalyticsEvent): void;
}

class NoopAnalytics implements Analytics {
  readonly log: AnalyticsEvent[] = [];
  track(event: AnalyticsEvent): void {
    this.log.push(event);
    if (import.meta.env.DEV && import.meta.env.MODE !== 'test') console.debug('[analytics]', event);
  }
}

export const analytics: Analytics & { log?: AnalyticsEvent[] } = new NoopAnalytics();
