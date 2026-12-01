import { useTranslation } from 'react-i18next';
import type { RecipeRecord } from '../../data';
import { Illustration } from '../../ui/illustrations';
import { productLook, TONE_BG } from '../../ui/look';

/** "What we're making: Pelmeni" — at the top of quick prices and "Your time". */
export function MakingBadge({
  recipe,
}: {
  recipe: Pick<RecipeRecord, 'name' | 'kind' | 'templateKey' | 'look'>;
}) {
  const { t } = useTranslation();
  const look = productLook(recipe);
  return (
    <div
      data-testid="making"
      className={['flex items-center gap-3 rounded-card p-3', TONE_BG[look.tone]].join(' ')}
    >
      <Illustration name={look.illustration} size={40} className="shrink-0 text-text" />
      <p className="flex min-w-0 flex-col">
        <span className="text-sm font-semibold text-muted">{t('onboarding.making')}</span>
        <span className="text-lg leading-tight font-extrabold break-words text-text">
          {recipe.name}
        </span>
      </p>
    </div>
  );
}
