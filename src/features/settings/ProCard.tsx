import { Crown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocale, useSettings } from '../../app/hooks';
import { openPaywall, useIsPro } from '../../app/pro';
import { APP_VERSION } from '../../config';
import { analytics } from '../../services/analytics';
import { getBilling, MockBilling } from '../../services/billing';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Switch } from '../../ui/Switch';
import { showToast } from '../../ui/toast';

/** Pro status, upgrade, "Restore purchases" (TZ §6) and the hidden mock switch for testing. */
export function ProCard() {
  const { t } = useTranslation();
  const locale = useLocale();
  const settings = useSettings();
  const isPro = useIsPro();
  const billing = getBilling();
  const [taps, setTaps] = useState(0);
  const [busy, setBusy] = useState(false);
  if (!settings) return null;

  async function restore() {
    setBusy(true);
    try {
      const active = await billing.restore();
      if (active) analytics.track({ name: 'restore_completed' });
      showToast({ message: active ? t('paywall.restored') : t('paywall.nothingToRestore') });
    } catch {
      showToast({ message: t('paywall.offline') });
    } finally {
      setBusy(false);
    }
  }

  const checked = settings.proEntitlement.checkedAt
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
        new Date(settings.proEntitlement.checkedAt),
      )
    : undefined;

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="pro-title">
      <div className="flex items-center gap-2">
        <Crown aria-hidden="true" className="text-accent" size={22} />
        <h2 id="pro-title" className="text-lg font-bold">
          {isPro ? t('pro.active') : t('pro.free')}
        </h2>
      </div>
      <p className="text-sm text-muted">
        {isPro ? t('pro.activeHint', { date: checked ?? '—' }) : t('pro.freeHint')}
      </p>
      {!isPro ? <Button onClick={() => openPaywall('settings')}>{t('pro.upgrade')}</Button> : null}
      <Button variant="ghost" onClick={() => void restore()} disabled={busy}>
        {t('paywall.restore')}
      </Button>
      {/* Hidden test switch (mock billing only): tap the version 5 times. */}
      <button
        type="button"
        className="-ml-2 min-h-12 min-w-12 self-start px-2 text-xs text-muted"
        onClick={() => setTaps((n) => n + 1)}
      >
        {t('pro.version', { version: APP_VERSION })}
      </button>
      {billing instanceof MockBilling && taps >= 5 ? (
        <Switch
          label={t('pro.debug')}
          checked={isPro}
          onChange={(on) => billing.set(on)}
          description={t('pro.debugHint')}
        />
      ) : null}
    </Card>
  );
}
