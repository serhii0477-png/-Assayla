import { Check, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { closePaywall, usePaywallTrigger, type PaywallTrigger } from '../../app/pro';
import { useSettings } from '../../app/hooks';
import { LINKS } from '../../config';
import { analytics } from '../../services/analytics';
import { haptic } from '../../services/native';
import { getBilling, type Offer, type PlanId } from '../../services/billing';
import { Button } from '../../ui/Button';
import { showToast } from '../../ui/toast';

/**
 * Paywall (TZ §8): one page, benefit headline, three points, plans (yearly highlighted),
 * "Try for free", "Restore purchases", terms & privacy, a clearly visible close button.
 * Never before the first result.
 */
export function PaywallHost() {
  const trigger = usePaywallTrigger();
  const settings = useSettings();
  if (!trigger || !settings) return null;
  if (!settings.firstResultSeen) return null; // never before the first result
  return <Paywall key={trigger} trigger={trigger} />;
}

function Paywall({ trigger }: { trigger: PaywallTrigger }) {
  const { t } = useTranslation();
  const titleId = useId();
  const billing = getBilling();
  const [offers, setOffers] = useState<Offer[]>();
  const [plan, setPlan] = useState<PlanId>('pro_yearly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    analytics.track({ name: 'paywall_viewed', trigger });
    closeButton.current?.focus();
    let cancelled = false;
    billing
      .getOffers()
      .then((o) => {
        if (!cancelled) setOffers(o);
      })
      .catch(() => {
        if (!cancelled) setOffers([]);
      });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePaywall();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelled = true;
      document.removeEventListener('keydown', onKey);
    };
  }, [billing, trigger]);

  const selected = offers?.find((o) => o.planId === plan) ?? offers?.[0];

  async function buy() {
    if (!selected || busy) return;
    setBusy(true);
    setError(false);
    const result = await billing.purchase(selected.planId);
    setBusy(false);
    if (result.status === 'purchased') {
      if (selected.trialDays) analytics.track({ name: 'trial_started' });
      analytics.track({ name: 'purchase_completed', plan: selected.planId });
      haptic();
      showToast({ message: t('paywall.welcome') });
      closePaywall();
    } else if (result.status === 'error') setError(true);
  }

  async function restore() {
    setBusy(true);
    try {
      const active = await billing.restore();
      if (active) {
        analytics.track({ name: 'restore_completed' });
        showToast({ message: t('paywall.restored') });
        closePaywall();
      } else showToast({ message: t('paywall.nothingToRestore') });
    } catch {
      showToast({ message: t('paywall.offline') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 overflow-y-auto bg-bg"
    >
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col gap-5 px-4 pt-[max(1rem,var(--inset-top))] pb-[max(1.5rem,var(--inset-bottom))]">
        <div className="flex justify-end">
          <button
            ref={closeButton}
            type="button"
            onClick={closePaywall}
            aria-label={t('common.close')}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-text"
          >
            <X aria-hidden="true" size={24} />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-accent">{t(`paywall.reason.${trigger}`)}</p>
          <h2 id={titleId} className="text-3xl leading-tight font-bold">
            {t('paywall.title')}
          </h2>
        </div>

        <ul className="flex flex-col gap-3">
          {(['products', 'insights', 'cards'] as const).map((k) => (
            <li key={k} className="flex gap-3">
              <Check aria-hidden="true" className="mt-0.5 shrink-0 text-accent" size={22} />
              <span>{t(`paywall.benefits.${k}`)}</span>
            </li>
          ))}
        </ul>

        {billing.kind === 'mock' ? (
          <p
            data-testid="paywall-demo"
            className="rounded-card bg-caution-soft p-3 text-sm text-caution"
          >
            {t('paywall.demo')}
          </p>
        ) : null}

        {offers === undefined ? (
          <p className="text-muted">{t('paywall.loading')}</p>
        ) : offers.length === 0 ? (
          <p className="text-muted">{t('paywall.offline')}</p>
        ) : (
          <fieldset data-testid="paywall-plans" className="flex flex-col gap-2">
            <legend className="sr-only">{t('paywall.plans')}</legend>
            {offers.map((o) => {
              const checked = selected?.planId === o.planId;
              return (
                <label
                  key={o.planId}
                  className={[
                    'flex min-h-16 cursor-pointer items-center gap-3 rounded-card border-2 p-4',
                    checked ? 'border-accent bg-accent-soft' : 'border-border bg-surface',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="plan"
                    className="h-5 w-5 accent-[var(--accent)]"
                    checked={checked}
                    onChange={() => setPlan(o.planId)}
                  />
                  <span className="flex flex-1 flex-col">
                    <span className="font-semibold">
                      {t(`paywall.period.${o.period}`)}
                      {o.planId === 'pro_yearly' ? (
                        <span className="ml-2 inline-block rounded-full bg-accent px-2 py-0.5 text-xs whitespace-nowrap text-on-accent">
                          {t('paywall.best')}
                        </span>
                      ) : null}
                    </span>
                    {o.trialDays ? (
                      <span className="text-sm text-muted">
                        {t('paywall.trial', { count: o.trialDays })}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-semibold tabular-nums">{o.priceString}</span>
                </label>
              );
            })}
          </fieldset>
        )}

        {error ? <p className="text-danger">{t('paywall.error')}</p> : null}

        <Button block onClick={() => void buy()} disabled={!selected || busy}>
          {selected?.trialDays ? t('paywall.tryFree') : t('paywall.subscribe')}
        </Button>
        <p className="text-center text-sm text-muted">{t('paywall.freeForever')}</p>

        <div className="flex flex-wrap justify-center gap-x-4 text-sm">
          <button
            type="button"
            className="min-h-12 font-semibold text-accent"
            onClick={() => void restore()}
          >
            {t('paywall.restore')}
          </button>
          <a
            className="flex min-h-12 items-center text-muted underline"
            href={LINKS.terms}
            target="_blank"
            rel="noreferrer"
          >
            {t('paywall.terms')}
          </a>
          <a
            className="flex min-h-12 items-center text-muted underline"
            href={LINKS.privacy}
            target="_blank"
            rel="noreferrer"
          >
            {t('paywall.privacy')}
          </a>
        </div>
      </div>
    </div>
  );
}
