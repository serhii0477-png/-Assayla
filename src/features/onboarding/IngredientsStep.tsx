import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDb, useLanguage, useLocale } from '../../app/hooks';
import { ingredientDisplayName, type RecipeRecord } from '../../data';
import { dec } from '../../domain';
import { Button } from '../../ui/Button';
import { formatQty } from '../../ui/format';
import { Screen } from '../../ui/Screen';
import { AddLineSheet } from '../products/AddLineSheet';
import { SuggestSheet } from '../products/SuggestSheet';
import { MakingBadge } from './MakingBadge';

/**
 * First step for a product that starts empty (own tile, "Create «…»" from search): what goes into
 * it — typed, dictated, a pasted recipe, or ticked from suggestions. Prices come next, time last.
 */
export function IngredientsStep({ recipe, onNext }: { recipe: RecipeRecord; onNext: () => void }) {
  const { t } = useTranslation();
  const db = useDb();
  const lang = useLanguage();
  const locale = useLocale();
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]) ?? [];
  const [adding, setAdding] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const lines = recipe.lines.filter((l) => l.kind === 'ingredient');

  return (
    <Screen
      title={t('onboarding.ingredients.title')}
      onBack={() => history.back()}
      backLabel={t('common.back')}
      footer={
        <Button block onClick={onNext}>
          {lines.length ? t('onboarding.ingredients.next') : t('onboarding.ingredients.later')}
        </Button>
      }
    >
      <MakingBadge recipe={recipe} />
      <h2 className="text-xl font-bold">
        {t('onboarding.ingredients.question', { name: recipe.name })}
      </h2>
      <p className="text-muted">{t('onboarding.ingredients.hint')}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setAdding(true)}>
          <Plus aria-hidden="true" size={18} />
          {t('editor.addIngredient')}
        </Button>
        <Button variant="ghost" onClick={() => setSuggesting(true)}>
          <Lightbulb aria-hidden="true" size={18} />
          {t('editor.suggest.open')}
        </Button>
      </div>
      {lines.length ? (
        <ul
          className="flex flex-col divide-y divide-border rounded-card bg-surface px-4 shadow-card"
          aria-label={t('onboarding.ingredients.added')}
        >
          {lines.map((l) => {
            const ing = ingredients.find((i) => i.id === l.refId);
            return (
              <li key={l.id} className="flex min-h-12 items-center gap-2 py-2">
                <span className="text-muted tabular-nums">
                  {formatQty(dec(l.qty), locale)} {t(`units.${l.unit}`)}
                </span>
                <span className="font-semibold break-words">
                  {ing ? ingredientDisplayName(ing, lang) : '…'}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-card bg-surface p-4 text-sm text-muted shadow-card">
          {t('onboarding.ingredients.empty')}
        </p>
      )}
      <AddLineSheet recipe={recipe} target="lines" open={adding} onClose={() => setAdding(false)} />
      {suggesting ? (
        <SuggestSheet recipe={recipe} target="lines" open onClose={() => setSuggesting(false)} />
      ) : null}
    </Screen>
  );
}
