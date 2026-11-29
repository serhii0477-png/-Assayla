import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useDb, useRepos, useSettings } from '../../app/hooks';
import { markOnboardingFinished } from '../../app/session';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { ResultView } from './ResultView';

/** Result screen: end of the first-3-minutes flow, and the product view until M4's editor. */
export function ResultScreen({ recipeId }: { recipeId: string }) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const db = useDb();
  const repos = useRepos();
  const settings = useSettings();
  const recipe = useLiveQuery(() => db.recipes.get(recipeId), [db, recipeId]);

  const isDraft = settings?.draftRecipeId === recipeId;

  async function onShown() {
    if (!settings || settings.firstResultSeen) return;
    const started = settings.firstLaunchAt ? Date.parse(settings.firstLaunchAt) : Date.now();
    const seconds = Math.max(0, Math.round((Date.now() - started) / 1000));
    analytics.track({ name: 'first_result_seen', seconds });
    await repos.settings.update({ firstResultSeen: true });
  }

  async function save() {
    if (!settings) return;
    if (!settings.onboardingDone) analytics.track({ name: 'onboarding_completed' });
    analytics.track({ name: 'product_saved' });
    await repos.settings.update({ onboardingDone: true, draftRecipeId: undefined });
    markOnboardingFinished();
    navigate('/', { replace: true });
  }

  if (!recipe || !settings) return <Screen>{null}</Screen>;

  return (
    <Screen
      title={recipe.name}
      onBack={() => (isDraft ? history.back() : navigate('/'))}
      backLabel={t('common.back')}
      footer={
        isDraft ? (
          <Button block onClick={() => void save()}>
            {t('result.save')}
          </Button>
        ) : (
          <Button block variant="secondary" onClick={() => navigate('/')}>
            {t('common.done')}
          </Button>
        )
      }
    >
      <ResultView recipeId={recipeId} onShown={() => void onShown()} />
    </Screen>
  );
}
