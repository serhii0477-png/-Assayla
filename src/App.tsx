import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { APP_NAME, SUPPORTED_LANGUAGES, type Language } from './config';
import { getDb, repositories } from './data';
import { BackupCard } from './features/settings/BackupCard';
import { changeLanguage } from './i18n';
import { isLanguage } from './i18n/detect';
import { BigNumber } from './ui/BigNumber';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { SegmentedControl } from './ui/SegmentedControl';
import { StatusChip } from './ui/StatusChip';
import { THEME_MODES, applyTheme, type ThemeMode } from './ui/theme';

/**
 * Skeleton (M0–M2): language + theme saved in Settings, data summary, backup, design preview.
 * Numbers in the preview are static demo strings from the TZ reference example, formatted by Intl.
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
  const db = getDb();
  const repo = repositories(db);
  const settings = useLiveQuery(() => db.settings.get('app'), [db]);
  const counts = useLiveQuery(
    async () => ({ recipes: await db.recipes.count(), ingredients: await db.ingredients.count() }),
    [db],
  );
  const theme: ThemeMode = settings?.theme ?? 'system';

  useEffect(() => applyTheme(theme), [theme]);

  function setLanguage(value: Language) {
    void changeLanguage(value);
    if (settings) void repo.settings.update({ language: value });
  }

  function setTheme(value: ThemeMode) {
    applyTheme(value);
    if (settings) void repo.settings.update({ theme: value });
  }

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
          onChange={setLanguage}
        />
        <SegmentedControl<ThemeMode>
          label={t('settings.theme.label')}
          value={theme}
          options={THEME_MODES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
          onChange={setTheme}
        />
      </Card>

      {counts ? (
        <Card className="flex flex-col gap-3">
          <p role="status">{t('shell.home.dataSummary', counts)}</p>
          {settings ? (
            <Button
              variant="secondary"
              onClick={() => void repo.recipes.createFromTemplate('cake', lng, settings)}
            >
              {t('shell.home.addSample')}
            </Button>
          ) : null}
        </Card>
      ) : null}

      <BackupCard />

      <Card className="flex flex-col gap-4" aria-labelledby="design-preview-title">
        <div>
          <h2 id="design-preview-title" className="text-lg font-bold">
            {t('design.preview.title')}
          </h2>
          <p className="text-sm text-muted">{t('design.preview.hint')}</p>
        </div>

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

        <Button block>{t('design.preview.primaryAction')}</Button>
      </Card>
    </div>
  );
}
