import { useLiveQuery } from 'dexie-react-hooks';
import { CircleCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDb, useLocale, useRepos, useSettings } from '../../app/hooks';
import { clearPriceAlerts } from '../../data';
import { marginStatus, pct, roundMoney, type ImpactRow } from '../../domain';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { formatMoney, formatPercent } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';

const STATUS_TEXT = { loss: 'text-danger', caution: 'text-caution', good: 'text-good' } as const;

/**
 * "Price change impact" sheet (TZ §6, feature 2): for each affected product — old → new cost and
 * margin, the new price that restores the target margin, and "Update price" per row.
 * "Apply" sets the new price on every product that has a current price.
 */
export function ImpactSheet({
  rows,
  onClose,
}: {
  rows: ImpactRow[] | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const locale = useLocale();
  const settings = useSettings();
  const recipes = useLiveQuery(() => db.recipes.toArray(), [db]);
  const [updated, setUpdated] = useState<Record<string, boolean>>({});
  const open = !!rows && rows.length > 0;

  // Badges stay on the cards until the price is updated or the banner is dismissed.
  useEffect(() => {
    if (rows?.length) analytics.track({ name: 'impact_sheet_opened' });
  }, [rows]);

  if (!open || !settings || !recipes) return null;
  const money = (v: Parameters<typeof formatMoney>[0]) => formatMoney(v, settings.currency, locale);

  async function updatePrice(row: ImpactRow) {
    if (!row.newRecommendedPrice || !settings) return;
    await repos.recipes.update(row.recipeId, {
      currentPrice: roundMoney(row.newRecommendedPrice, settings.currency).toString(),
    });
    await clearPriceAlerts(db, [row.recipeId]);
    setUpdated((u) => ({ ...u, [row.recipeId]: true }));
  }

  const applicable = rows.filter(
    (r) => r.newRecommendedPrice && r.oldMargin !== null && !updated[r.recipeId],
  );

  async function applyAll() {
    for (const r of applicable) await updatePrice(r);
    onClose();
  }

  return (
    <Sheet open title={t('impact.title')} onClose={onClose} closeLabel={t('common.close')}>
      <p className="text-muted">{t('impact.hint', { count: rows.length })}</p>
      <ul className="flex flex-col gap-3" data-testid="impact-rows">
        {rows.map((row) => {
          const recipe = recipes.find((r) => r.id === row.recipeId);
          if (!recipe) return null;
          const target = pct(recipe.targetMarginPct ?? settings.targetMarginPct);
          const status = row.newMargin ? marginStatus(row.newMargin, target) : undefined;
          return (
            <li
              key={row.recipeId}
              className="flex flex-col gap-1 rounded-card border border-border p-3"
            >
              <p className="font-semibold break-words">{recipe.name}</p>
              <p className="text-sm tabular-nums">
                {t('impact.cost', {
                  before: money(row.oldUnitCost),
                  after: money(row.newUnitCost),
                })}
              </p>
              {row.oldMargin && row.newMargin ? (
                <p className="text-sm tabular-nums">
                  {t('impact.margin', { before: formatPercent(row.oldMargin, locale) })}{' '}
                  <span className={status ? `font-semibold ${STATUS_TEXT[status]}` : ''}>
                    {formatPercent(row.newMargin, locale)}
                  </span>
                </p>
              ) : null}
              {row.newRecommendedPrice ? (
                <p className="text-sm tabular-nums">
                  {t('impact.newPrice', {
                    price: money(row.newRecommendedPrice),
                    margin: recipe.targetMarginPct ?? settings.targetMarginPct,
                  })}
                </p>
              ) : null}
              {!row.complete ? (
                <p className="text-sm text-caution">{t('home.card.incomplete')}</p>
              ) : null}
              {updated[row.recipeId] ? (
                <p className="flex items-center gap-1 text-sm font-semibold text-good">
                  <CircleCheck aria-hidden="true" size={16} />
                  {t('impact.updated')}
                </p>
              ) : row.newRecommendedPrice ? (
                <Button
                  variant="secondary"
                  className="self-start"
                  onClick={() => void updatePrice(row)}
                >
                  {t('impact.updatePrice', { price: money(row.newRecommendedPrice) })}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Button block onClick={() => void (applicable.length ? applyAll() : onClose())}>
        {applicable.length ? t('impact.apply', { count: applicable.length }) : t('common.done')}
      </Button>
    </Sheet>
  );
}
