import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useCalcContext, useLocale, useRepos } from '../../app/hooks';
import type { RecipeRecord } from '../../data';
import { ingredientsWeightPerUnit } from '../../domain';
import { AutosaveNumber } from '../../ui/AutosaveFields';
import { formatQty } from '../../ui/format';

/**
 * Weight of one item and portions in it — for "price per kg" and "price per portion".
 * The weight hint shows the sum of the ingredients as a starting point.
 */
export function PortionFields({ recipe }: { recipe: RecipeRecord }) {
  const { t } = useTranslation();
  const repos = useRepos();
  const locale = useLocale();
  const ctx = useCalcContext();
  const estimate = useMemo(() => {
    const domain = ctx?.recipes.get(recipe.id);
    return domain && ctx ? ingredientsWeightPerUnit(domain, ctx) : undefined;
  }, [ctx, recipe.id]);
  const update = (patch: Partial<RecipeRecord>) => void repos.recipes.update(recipe.id, patch);
  const weightHint = estimate
    ? `${t('editor.time.weightHint')} ${t('editor.time.weightEstimate', {
        grams: formatQty(estimate.toDecimalPlaces(0), locale),
      })}`
    : t('editor.time.weightHint');

  return (
    <div className="flex flex-col gap-4">
      <AutosaveNumber
        key={`weight-${recipe.unitWeightG ?? ''}`}
        label={t('editor.time.weight')}
        hint={weightHint}
        initial={recipe.unitWeightG ?? ''}
        suffix={t('units.g')}
        min={1}
        allowEmpty
        onSave={(v) => update({ unitWeightG: v?.toString() })}
      />
      <AutosaveNumber
        key={`portions-${recipe.portionsPerUnit ?? ''}`}
        label={t('editor.time.portions')}
        hint={t('editor.time.portionsHint')}
        initial={recipe.portionsPerUnit === undefined ? '' : String(recipe.portionsPerUnit)}
        min={1}
        max={1000}
        allowEmpty
        onSave={(v) =>
          update({ portionsPerUnit: v ? Math.max(1, Math.round(v.toNumber())) : undefined })
        }
      />
    </div>
  );
}
