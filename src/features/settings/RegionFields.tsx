import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import { isLanguage, SUPPORTED_LANGUAGES, type Language } from '../../config';
import type { SettingsRecord } from '../../data';
import { changeLanguage } from '../../i18n';
import { currencyOptions } from '../../ui/format';
import { SegmentedControl } from '../../ui/SegmentedControl';

const UNIT_SYSTEMS = ['metric', 'us', 'uk'] as const;
const POPULAR = ['UAH', 'EUR', 'USD', 'PLN', 'GBP'];

/** Language, currency and measurement system — shared by Welcome and Settings. */
export function RegionFields() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const locale = useLocale();
  const settings = useSettings();
  const repos = useRepos();
  const currencyId = useId();
  const languageId = useId();
  const options = useMemo(() => {
    const all = currencyOptions(locale);
    const popular = POPULAR.map((c) => all.find((o) => o.code === c)).filter(
      (o): o is { code: string; name: string } => Boolean(o),
    );
    const rest = all
      .filter((o) => !POPULAR.includes(o.code))
      .sort((a, b) => a.name.localeCompare(b.name, locale));
    return { popular, rest };
  }, [locale]);

  if (!settings) return null;

  function setLanguage(value: Language) {
    void changeLanguage(value);
    void repos.settings.update({ language: value });
  }

  function setUnitSystem(value: SettingsRecord['unitSystem']) {
    void repos.settings.update({ unitSystem: value, cupMl: value === 'us' ? '240' : '250' });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={languageId} className="text-sm font-medium text-muted">
          {t('settings.language.label')}
        </label>
        <select
          id={languageId}
          value={lang}
          onChange={(e) => {
            if (isLanguage(e.target.value)) setLanguage(e.target.value);
          }}
          className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
        >
          {SUPPORTED_LANGUAGES.map((value) => (
            <option key={value} value={value} lang={value}>
              {t(`settings.language.${value}`)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={currencyId} className="text-sm font-medium text-muted">
          {t('settings.currency.label')}
        </label>
        <select
          id={currencyId}
          value={settings.currency}
          onChange={(e) => void repos.settings.update({ currency: e.target.value })}
          className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
        >
          <optgroup label={t('settings.currency.popular')}>
            {options.popular.map((o) => (
              <option key={o.code} value={o.code}>
                {o.code} — {o.name}
              </option>
            ))}
          </optgroup>
          <optgroup label={t('settings.currency.all')}>
            {options.rest.map((o) => (
              <option key={o.code} value={o.code}>
                {o.code} — {o.name}
              </option>
            ))}
          </optgroup>
        </select>
        <p className="text-sm text-muted">{t('settings.currency.hint')}</p>
      </div>

      <SegmentedControl<SettingsRecord['unitSystem']>
        label={t('settings.units.label')}
        value={settings.unitSystem}
        options={UNIT_SYSTEMS.map((value) => ({ value, label: t(`settings.units.${value}`) }))}
        onChange={setUnitSystem}
      />
    </div>
  );
}
