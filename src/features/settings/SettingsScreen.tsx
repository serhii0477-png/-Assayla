import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocale, useRepos, useSettings } from '../../app/hooks';
import { parseUserNumber } from '../../domain';
import { Card } from '../../ui/Card';
import { currencySymbol } from '../../ui/format';
import { NumberField } from '../../ui/NumberField';
import { Screen } from '../../ui/Screen';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { THEME_MODES, applyTheme, type ThemeMode } from '../../ui/theme';
import { BackupCard } from './BackupCard';
import { RegionFields } from './RegionFields';

/**
 * Text field that autosaves a valid number on blur (TZ §6: no "Save" buttons while editing).
 * Rendered with `key={initial}` so an outside change resets the text.
 */
function AutosaveNumber({
  label,
  hint,
  initial,
  suffix,
  max,
  onSave,
}: {
  label: string;
  hint: string;
  initial: string;
  suffix: string;
  max?: number;
  onSave: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string>();
  return (
    <NumberField
      label={label}
      hint={hint}
      value={text}
      onChange={setText}
      suffix={suffix}
      error={error}
      onBlur={() => {
        const v = parseUserNumber(text);
        if (!v || v.lt(0) || (max !== undefined && v.gt(max))) {
          setError(t('errors.number'));
          return;
        }
        setError(undefined);
        if (v.toString() !== initial) onSave(v.toString());
      }}
    />
  );
}

/** Settings (basic, M3): profile numbers, region, theme, backup. Full screen in M4/M7. */
export function SettingsScreen() {
  const { t } = useTranslation();
  const repos = useRepos();
  const locale = useLocale();
  const settings = useSettings();
  if (!settings) return <Screen withTabBar>{null}</Screen>;

  function setTheme(value: ThemeMode) {
    applyTheme(value);
    void repos.settings.update({ theme: value });
  }

  return (
    <Screen title={t('nav.settings')} withTabBar>
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold">{t('settings.profile.title')}</h2>
        <AutosaveNumber
          key={`rate-${settings.hourlyRate}`}
          label={t('onboarding.time.rate')}
          hint={t('onboarding.time.rateHint')}
          initial={settings.hourlyRate}
          suffix={`${currencySymbol(settings.currency, locale)} / ${t('units.hour')}`}
          onSave={(v) => void repos.settings.update({ hourlyRate: v })}
        />
        <AutosaveNumber
          key={`margin-${settings.targetMarginPct}`}
          label={t('settings.profile.targetMargin')}
          hint={t('settings.profile.targetMarginHint')}
          initial={String(settings.targetMarginPct)}
          suffix="%"
          max={95}
          onSave={(v) => void repos.settings.update({ targetMarginPct: Number(v) })}
        />
        <AutosaveNumber
          key={`hidden-${settings.defaultHiddenTimePct}`}
          label={t('settings.profile.hiddenTime')}
          hint={t('settings.profile.hiddenTimeHint')}
          initial={String(settings.defaultHiddenTimePct)}
          suffix="%"
          max={500}
          onSave={(v) => void repos.settings.update({ defaultHiddenTimePct: Number(v) })}
        />
      </Card>

      <Card className="flex flex-col gap-4">
        <RegionFields />
        <SegmentedControl<ThemeMode>
          label={t('settings.theme.label')}
          value={settings.theme}
          options={THEME_MODES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
          onChange={setTheme}
        />
      </Card>

      <BackupCard />
    </Screen>
  );
}
