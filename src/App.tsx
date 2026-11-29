import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { APP_NAME, SUPPORTED_LANGUAGES, type Language } from './config';
import { changeLanguage } from './i18n';
import { isLanguage } from './i18n/detect';
import { BigNumber } from './ui/BigNumber';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { SegmentedControl } from './ui/SegmentedControl';
import { StatusChip } from './ui/StatusChip';
import {
  ACCENTS,
  THEME_MODES,
  applyAccent,
  applyTheme,
  type Accent,
  type ThemeMode,
} from './ui/theme';

/**
 * M0 skeleton: language + theme switch and a design preview for owner approval.
 * Numbers below are static demo strings from the reference example (TZ §5), formatted by Intl only.
 */
const DEMO = { unitCost: '31.875', price: '45.54', hourly: '24.11' } as const;

function formatDemo(value: `${number}`, lng: string): string {
  const fmt = new Intl.NumberFormat(lng === 'uk' ? 'uk-UA' : 'en-US', {
    style: 'currency',
    currency: 'USD',
  });
  // Intl.NumberFormat accepts decimal strings exactly, without float conversion (ES2023).
  return fmt.format(value);
}

export default function App() {
  const { t, i18n } = useTranslation();
  const lng = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en';
  const [theme, setTheme] = useState<ThemeMode>('system');
  const [accent, setAccent] = useState<Accent>('plum');

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => applyAccent(accent), [accent]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-8">
      <header className="pt-2">
        <p className="text-sm font-semibold text-accent">
          {APP_NAME} · {t('app.tagline')}
        </p>
        <h1 className="mt-1 text-2xl leading-tight font-bold">{t('shell.home.title')}</h1>
        <p className="mt-1 text-muted">{t('shell.home.subtitle')}</p>
      </header>

      <Card className="flex flex-col gap-4">
        <SegmentedControl<Language>
          label={t('settings.language.label')}
          value={lng}
          options={SUPPORTED_LANGUAGES.map((value) => ({
            value,
            label: t(`settings.language.${value}`),
          }))}
          onChange={(value) => void changeLanguage(value)}
        />
        <SegmentedControl<ThemeMode>
          label={t('settings.theme.label')}
          value={theme}
          options={THEME_MODES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
          onChange={setTheme}
        />
      </Card>

      <Card className="flex flex-col gap-4" aria-labelledby="design-preview-title">
        <div>
          <h2 id="design-preview-title" className="text-lg font-bold">
            {t('design.preview.title')}
          </h2>
          <p className="text-sm text-muted">{t('design.preview.hint')}</p>
        </div>
        <SegmentedControl<Accent>
          label={t('design.preview.accentLabel')}
          value={accent}
          options={ACCENTS.map((value) => ({ value, label: t(`design.preview.accent.${value}`) }))}
          onChange={setAccent}
        />

        <div className="flex flex-col gap-4 rounded-card bg-surface-2 p-4">
          <BigNumber
            label={t('design.preview.unitCost')}
            value={formatDemo(DEMO.unitCost, lng)}
            hint={t('design.preview.unitCostHint')}
          />
          <BigNumber
            label={t('design.preview.recommendedPrice')}
            value={formatDemo(DEMO.price, lng)}
            hint={t('design.preview.recommendedPriceHint')}
          />
          <BigNumber
            label={t('design.preview.hourlyPay')}
            value={formatDemo(DEMO.hourly, lng)}
            hint={t('design.preview.hourlyPayHint')}
          />
          <div className="flex flex-wrap gap-2">
            <StatusChip status="loss" />
            <StatusChip status="caution" />
            <StatusChip status="good" />
          </div>
        </div>

        <p className="text-sm text-muted">{t('shell.home.productCount', { count: 3 })}</p>

        <div className="flex flex-col gap-2">
          <Button block>{t('design.preview.primaryAction')}</Button>
          <Button block variant="ghost">
            {t('design.preview.secondaryAction')}
          </Button>
        </div>
      </Card>
    </div>
  );
}
