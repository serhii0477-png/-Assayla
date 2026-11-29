import {
  Cake,
  Cookie,
  Droplets,
  Flame,
  Gift,
  type LucideIcon,
  MoreHorizontal,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useLanguage, useRepos, useSettings } from '../../app/hooks';
import { useProGate } from '../../app/pro';
import { FREE_LIMITS } from '../../config';
import { getTemplate } from '../../data';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';

interface Choice {
  key: string; // template key
  /** Category label; without it the template's own name is shown. */
  labelKey?: string;
  Icon: LucideIcon;
}

/** "What do you make?" cards (TZ §6 step 2). */
const MAIN: Choice[] = [
  { key: 'cake', labelKey: 'onboarding.pick.cakes', Icon: Cake },
  { key: 'cookies', labelKey: 'onboarding.pick.cookies', Icon: Cookie },
  { key: 'soy_candle', labelKey: 'onboarding.pick.candles', Icon: Flame },
  { key: 'soap', labelKey: 'onboarding.pick.soap', Icon: Droplets },
];

const MORE: Choice[] = [
  { key: 'cupcakes', Icon: Cake },
  { key: 'cheesecake', Icon: Cake },
  { key: 'gingerbread', Icon: Cookie },
  { key: 'candies', Icon: Gift },
  { key: 'reed_diffuser', Icon: Sparkles },
];

function ChoiceCard({ choice, onPick }: { choice: Choice; onPick: (key: string) => void }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const label = choice.labelKey ? t(choice.labelKey) : getTemplate(choice.key)?.names[lang];
  const { Icon } = choice;
  return (
    <button
      type="button"
      onClick={() => onPick(choice.key)}
      className="flex min-h-24 flex-col items-start justify-between gap-2 rounded-card border border-border bg-surface p-4 text-left text-base font-semibold hover:border-accent"
    >
      <Icon aria-hidden="true" className="text-accent" size={28} />
      {label}
    </button>
  );
}

export function TemplatePicker() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const lang = useLanguage();
  const repos = useRepos();
  const settings = useSettings();
  const gate = useProGate();
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);

  async function pick(templateKey: string) {
    if (!settings || busy) return;
    if (
      settings.onboardingDone &&
      (await repos.recipes.count()) >= FREE_LIMITS.products &&
      !gate('product_limit')
    ) {
      return;
    }
    setBusy(true);
    // Restarting onboarding replaces the unsaved draft instead of piling up copies.
    if (!settings.onboardingDone && settings.draftRecipeId) {
      await repos.recipes.remove(settings.draftRecipeId);
    }
    const recipe = await repos.recipes.createFromTemplate(templateKey, lang, settings);
    await repos.settings.update({ draftRecipeId: recipe.id });
    analytics.track({ name: 'template_selected', template: templateKey });
    navigate(`/p/${recipe.id}/prices`);
  }

  return (
    <Screen
      title={t('onboarding.pick.title')}
      onBack={() => history.back()}
      backLabel={t('common.back')}
      footer={
        <Button variant="ghost" block onClick={() => void pick('blank')} disabled={busy}>
          {t('onboarding.pick.skip')}
        </Button>
      }
    >
      <p className="text-muted">{t('onboarding.pick.hint')}</p>
      <div className="grid grid-cols-2 gap-3">
        {MAIN.map((c) => (
          <ChoiceCard key={c.key} choice={c} onPick={(k) => void pick(k)} />
        ))}
        {more ? null : (
          <button
            type="button"
            onClick={() => setMore(true)}
            className="flex min-h-24 flex-col items-start justify-between gap-2 rounded-card border border-dashed border-border p-4 text-left text-base font-semibold"
          >
            <MoreHorizontal aria-hidden="true" className="text-accent" size={28} />
            {t('onboarding.pick.other')}
          </button>
        )}
        {more
          ? MORE.map((c) => <ChoiceCard key={c.key} choice={c} onPick={(k) => void pick(k)} />)
          : null}
      </div>
    </Screen>
  );
}
