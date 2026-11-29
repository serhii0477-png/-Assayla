import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useLanguage, useRepos, useSettings } from '../../app/hooks';
import { useProGate } from '../../app/pro';
import { FREE_LIMITS } from '../../config';
import { getTemplate, TEMPLATE_GROUPS } from '../../data';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { Illustration } from '../../ui/illustrations';
import { productLook, TONE_BG } from '../../ui/look';
import { Screen } from '../../ui/Screen';

function ChoiceCard({ templateKey, onPick }: { templateKey: string; onPick: () => void }) {
  const lang = useLanguage();
  const template = getTemplate(templateKey);
  if (!template) return null;
  const look = productLook({ templateKey, kind: template.kind });
  return (
    <button
      type="button"
      onClick={onPick}
      className={[
        'flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-card p-3 text-center text-base leading-snug font-extrabold shadow-card',
        'transition-transform hover:-translate-y-0.5',
        TONE_BG[look.tone],
      ].join(' ')}
    >
      <Illustration name={look.illustration} size={48} className="text-text" />
      {template.names[lang]}
    </button>
  );
}

/** "What do you make?" (TZ §6 step 2): one tap creates a product from a template. */
export function TemplatePicker() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const lang = useLanguage();
  const repos = useRepos();
  const settings = useSettings();
  const gate = useProGate();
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
      {TEMPLATE_GROUPS.map((group) => (
        <section
          key={group.key}
          aria-labelledby={`pick-${group.key}`}
          className="flex flex-col gap-2"
        >
          <h2 id={`pick-${group.key}`} className="pt-1 text-lg font-extrabold">
            {t(`onboarding.pick.groups.${group.key}`)}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {group.templates.map((key) => (
              <ChoiceCard key={key} templateKey={key} onPick={() => void pick(key)} />
            ))}
          </div>
        </section>
      ))}
    </Screen>
  );
}
