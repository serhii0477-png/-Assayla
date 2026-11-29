import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useLocale, useRepos, useSettings } from '../../app/hooks';
import { APP_NAME } from '../../config';
import { AutosaveText } from '../../ui/AutosaveFields';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { Sheet } from '../../ui/Sheet';
import { RegionFields } from '../settings/RegionFields';

/** Step 1 (TZ §6): one screen, auto-detected language/currency/units, "Start". No sign-up. */
export function Welcome() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const settings = useSettings();
  const locale = useLocale();
  const repos = useRepos();
  const [sheet, setSheet] = useState(false);

  return (
    <Screen
      footer={
        <Button block onClick={() => navigate('/start')}>
          {t('onboarding.welcome.start')}
        </Button>
      }
    >
      <div className="flex flex-1 flex-col justify-center gap-6 py-8">
        <img src="/icon.svg" alt="" width={72} height={72} className="h-18 w-18" />
        <div className="flex flex-col gap-2">
          <p className="text-base font-black text-accent">{APP_NAME}</p>
          <h1 className="text-3xl leading-tight font-extrabold">{t('onboarding.welcome.title')}</h1>
          <p className="text-lg text-muted">{t('onboarding.welcome.body')}</p>
        </div>

        {settings ? (
          <AutosaveText
            key={`name-${settings.userName ?? ''}`}
            label={t('onboarding.welcome.nameLabel')}
            initial={settings.userName ?? ''}
            maxLength={40}
            allowEmpty
            autoComplete="given-name"
            onSave={(v) => void repos.settings.update({ userName: v })}
          />
        ) : null}

        {settings ? (
          <div className="flex flex-wrap items-center gap-x-2 rounded-card bg-surface-2 p-4">
            <p className="flex-1" lang={locale}>
              {t('onboarding.welcome.detected', {
                language: t(`settings.language.${settings.language}`),
                currency: settings.currency,
                units: t(`settings.units.${settings.unitSystem}`),
              })}
            </p>
            <button
              type="button"
              onClick={() => setSheet(true)}
              className="min-h-12 rounded-xl px-2 font-semibold text-accent"
            >
              {t('onboarding.welcome.change')}
            </button>
          </div>
        ) : null}
      </div>

      <Sheet
        open={sheet}
        title={t('onboarding.welcome.changeTitle')}
        onClose={() => setSheet(false)}
        closeLabel={t('common.done')}
      >
        <RegionFields />
      </Sheet>
    </Screen>
  );
}
