import { MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useLanguage, useRepos, useSettings } from '../../app/hooks';
import { useProGate } from '../../app/pro';
import { FREE_LIMITS } from '../../config';
import { getTemplate } from '../../data';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { Illustration } from '../../ui/illustrations';
import { productLook, TONE_BG } from '../../ui/look';
import { Screen } from '../../ui/Screen';

interface Choice {
  key: string; // template key
  /** Category label; without it the template's own name is shown. */
  labelKey?: string;
}

/** "What do you make?" cards (TZ §6 step 2). */
const MAIN: Choice[] = [
  { key: 'cake', labelKey: 'onboarding.pick.cakes' },
  { key: 'cookies', labelKey: 'onboarding.pick.cookies' },
  { key: 'soy_candle', labelKey: 'onboarding.pick.candles' },
  { key: 'soap', labelKey: 'onboarding.pick.soap' },
];

const MORE: Choice[] = [
  { key: 'cupcakes' },
  { key: 'cheesecake' },
  { key: 'gingerbread' },
  { key: 'candies' },
  { key: 'reed_diffuser' },
];

function ChoiceCard({ choice, onPick }: { choice: Choice; onPick: (key: string) => void }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const label = choice.labelKey ? t(choice.labelKey) : getTemplate(choice.key)?.names[lang];
  const template = getTemplate(choice.key);
  const look = productLook({ templateKey: choice.key, kind: template?.kind ?? 'other' });
  return (
    <button
      type="button"
      onClick={() => onPick(choice.key)}
      className={[
        'flex min-h-32 flex-col items-center justify-center gap-2 rounded-card p-4 text-center text-base font-extrabold shadow-card',
        'transition-transform hover:-translate-y-0.5',
        TONE_BG[look.tone],
      ].join(' ')}
    >
      <Illustration name={look.illustration} size={56} className="text-text" />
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
            className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-border p-4 text-center text-base font-extrabold"
          >
            <MoreHorizontal aria-hidden="true" className="text-accent" size={36} />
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
