import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useLocale, useRepos, useSettings } from '../../app/hooks';
import { LINKS } from '../../config';
import { AutosaveNumber, AutosaveText } from '../../ui/AutosaveFields';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { currencySymbol } from '../../ui/format';
import { Screen } from '../../ui/Screen';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { THEME_MODES, applyTheme, type ThemeMode } from '../../ui/theme';
import { showToast } from '../../ui/toast';
import { ReminderSetting } from '../reminders/Reminders';
import { remindersSupported } from '../../services/reminders';
import { BackupCard } from './BackupCard';
import { ProCard } from './ProCard';
import { RegionFields } from './RegionFields';

const THEME_ICONS = {
  system: <Monitor aria-hidden="true" size={18} />,
  light: <Sun aria-hidden="true" size={18} />,
  dark: <Moon aria-hidden="true" size={18} />,
} as const;

/** Settings: appearance (name, light/dark theme), profile numbers, region, Pro, backup. */
export function SettingsScreen() {
  const { t } = useTranslation();
  const repos = useRepos();
  const locale = useLocale();
  const settings = useSettings();
  const [, navigate] = useLocation();
  if (!settings) return <Screen withTabBar>{null}</Screen>;

  /** Everything saves on its own; this commits the field being typed in and says so out loud. */
  function confirm() {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    // Let the blurred field validate and save first.
    window.setTimeout(() => {
      const invalid = document.querySelector<HTMLElement>('main [aria-invalid="true"]');
      if (invalid) {
        invalid.focus();
        showToast({ message: t('settings.fixField') });
        return;
      }
      showToast({ message: t('settings.saved') });
      navigate('/');
    }, 0);
  }

  function setTheme(value: ThemeMode) {
    applyTheme(value);
    void repos.settings.update({ theme: value });
  }

  return (
    <Screen title={t('nav.settings')} withTabBar>
      <Card tone="peach" className="flex flex-col gap-4">
        <h2 className="text-lg font-extrabold">{t('settings.appearance.title')}</h2>
        <SegmentedControl<ThemeMode>
          label={t('settings.theme.label')}
          value={settings.theme}
          options={THEME_MODES.map((value) => ({
            value,
            label: t(`settings.theme.${value}`),
            icon: THEME_ICONS[value],
          }))}
          onChange={setTheme}
        />
        <AutosaveText
          key={`name-${settings.userName ?? ''}`}
          label={t('settings.profile.name')}
          hint={t('onboarding.welcome.nameHint')}
          initial={settings.userName ?? ''}
          maxLength={40}
          allowEmpty
          autoComplete="given-name"
          onSave={(v) => void repos.settings.update({ userName: v })}
        />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-extrabold">{t('settings.profile.title')}</h2>
        <AutosaveNumber
          key={`rate-${settings.hourlyRate}`}
          label={t('onboarding.time.rate')}
          hint={t('onboarding.time.rateHint')}
          initial={settings.hourlyRate}
          suffix={`${currencySymbol(settings.currency, locale)} / ${t('units.hour')}`}
          onSave={(v) => v && void repos.settings.update({ hourlyRate: v.toString() })}
        />
        <AutosaveNumber
          key={`margin-${settings.targetMarginPct}`}
          label={t('settings.profile.targetMargin')}
          hint={t('settings.profile.targetMarginHint')}
          initial={String(settings.targetMarginPct)}
          suffix="%"
          max={95}
          onSave={(v) => v && void repos.settings.update({ targetMarginPct: v.toNumber() })}
        />
        <AutosaveNumber
          key={`hidden-${settings.defaultHiddenTimePct}`}
          label={t('settings.profile.hiddenTime')}
          hint={t('settings.profile.hiddenTimeHint')}
          initial={String(settings.defaultHiddenTimePct)}
          suffix="%"
          max={500}
          onSave={(v) => v && void repos.settings.update({ defaultHiddenTimePct: v.toNumber() })}
        />
      </Card>

      <Card className="flex flex-col gap-4">
        <RegionFields />
      </Card>

      {remindersSupported() ? (
        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-extrabold">{t('settings.reminder.title')}</h2>
          <ReminderSetting />
        </Card>
      ) : null}

      <ProCard />
      <BackupCard />

      <Button block onClick={confirm} data-testid="settings-confirm">
        <Check aria-hidden="true" size={20} />
        {t('settings.confirm')}
      </Button>

      <nav aria-label={t('settings.legal')} className="flex flex-wrap justify-center gap-x-4">
        <a
          href={LINKS.privacy}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-12 items-center px-2 font-semibold text-accent"
        >
          {t('paywall.privacy')}
        </a>
        <a
          href={LINKS.terms}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-12 items-center px-2 font-semibold text-accent"
        >
          {t('paywall.terms')}
        </a>
      </nav>
    </Screen>
  );
}
