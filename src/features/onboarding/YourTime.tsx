import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useDb, useLocale, useRepos, useSettings } from '../../app/hooks';
import type { RecipeRecord, SettingsRecord } from '../../data';
import { parseUserNumber } from '../../domain';
import { Button } from '../../ui/Button';
import { currencySymbol } from '../../ui/format';
import { NumberField } from '../../ui/NumberField';
import { MakingBadge } from './MakingBadge';
import { Screen } from '../../ui/Screen';

/** Step 4 (TZ §6): minutes per batch + desired pay per hour. */
export function YourTime({ recipeId }: { recipeId: string }) {
  const db = useDb();
  const settings = useSettings();
  const recipe = useLiveQuery(() => db.recipes.get(recipeId), [db, recipeId]);
  if (!recipe || !settings) return <Screen>{null}</Screen>;
  return <YourTimeForm recipe={recipe} settings={settings} />;
}

function YourTimeForm({ recipe, settings }: { recipe: RecipeRecord; settings: SettingsRecord }) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const repos = useRepos();
  const locale = useLocale();
  const [minutes, setMinutes] = useState(recipe.activeMinutes === '0' ? '' : recipe.activeMinutes);
  const [rate, setRate] = useState(settings.hourlyRate === '0' ? '' : settings.hourlyRate);
  const [errors, setErrors] = useState<{ minutes?: string; rate?: string }>({});

  async function submit() {
    const m = minutes.trim() === '' ? undefined : parseUserNumber(minutes);
    const r = rate.trim() === '' ? undefined : parseUserNumber(rate);
    const next: typeof errors = {};
    if (minutes.trim() !== '' && (!m || m.lt(0))) next.minutes = t('errors.number');
    if (rate.trim() !== '' && (!r || r.lt(0))) next.rate = t('errors.number');
    setErrors(next);
    if (next.minutes || next.rate) return;
    await repos.recipes.update(recipe.id, { activeMinutes: m?.toString() ?? '0' });
    if (r) await repos.settings.update({ hourlyRate: r.toString() });
    navigate(`/p/${recipe.id}/result`);
  }

  return (
    <Screen
      title={t('onboarding.time.title')}
      onBack={() => history.back()}
      backLabel={t('common.back')}
      footer={
        <Button block onClick={() => void submit()}>
          {t('onboarding.time.submit')}
        </Button>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <MakingBadge recipe={recipe} />
        <NumberField
          label={t('onboarding.time.minutes')}
          value={minutes}
          onChange={setMinutes}
          suffix={t('units.min')}
          hint={t('onboarding.time.minutesHint', { pct: settings.defaultHiddenTimePct })}
          error={errors.minutes}
          autoFocus
        />
        <NumberField
          label={t('onboarding.time.rate')}
          value={rate}
          onChange={setRate}
          suffix={`${currencySymbol(settings.currency, locale)} / ${t('units.hour')}`}
          hint={t('onboarding.time.rateHint')}
          error={errors.rate}
        />
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Screen>
  );
}
