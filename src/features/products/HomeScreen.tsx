import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb, ListOrdered, Plus, RefreshCw } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'wouter';
import { useCalcContext, useDb, useLocale, useRepos, useSettings } from '../../app/hooks';
import { useProGate } from '../../app/pro';
import { FREE_LIMITS } from '../../config';
import { analyzeRecipe } from '../../domain';
import { Button } from '../../ui/Button';
import { formatMoney } from '../../ui/format';
import { Screen } from '../../ui/Screen';
import { StatusChip } from '../../ui/StatusChip';

/** Products (home, TZ §6): cards with cost, price and margin status; "+ New product". */
export function HomeScreen() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const db = useDb();
  const repos = useRepos();
  const locale = useLocale();
  const settings = useSettings();
  const gate = useProGate();
  const ctx = useCalcContext();
  const recipes = useLiveQuery(() => db.recipes.orderBy('updatedAt').reverse().toArray(), [db]);

  const rows = useMemo(() => {
    if (!ctx || !recipes) return [];
    return recipes.map((r) => ({ recipe: r, analysis: analyzeRecipe(r.id, ctx) }));
  }, [ctx, recipes]);

  if (!settings || !recipes) return <Screen withTabBar>{null}</Screen>;
  const { currency } = settings;

  function newProduct() {
    // Free: up to 3 products (TZ §8 trigger 1). Existing products always keep working.
    if (recipes && recipes.length >= FREE_LIMITS.products && !gate('product_limit')) return;
    navigate('/start');
  }

  return (
    <Screen
      title={t('home.title')}
      eyebrow={recipes.length ? t('home.count', { count: recipes.length }) : undefined}
      actions={
        recipes.length ? (
          <button
            type="button"
            onClick={() => gate('price_list') && navigate('/pricelist')}
            className="flex min-h-12 items-center gap-1 rounded-xl px-2 font-semibold text-accent"
          >
            <ListOrdered aria-hidden="true" size={20} />
            {t('priceList.open')}
          </button>
        ) : undefined
      }
      withTabBar
      footer={
        <Button block onClick={newProduct}>
          <Plus aria-hidden="true" size={20} />
          {t('home.newProduct')}
        </Button>
      }
    >
      {!settings.homeHintDismissed && recipes.length > 0 ? (
        <div role="note" className="flex gap-3 rounded-card bg-accent-soft p-4">
          <Lightbulb aria-hidden="true" className="mt-0.5 shrink-0 text-accent" size={22} />
          <div className="flex flex-1 flex-col gap-2">
            <p>{t('home.hint')}</p>
            <div className="flex flex-wrap gap-x-4">
              <Link href="/ingredients" className="min-h-12 py-3 font-semibold text-accent">
                {t('home.hintAction')}
              </Link>
              <button
                type="button"
                className="min-h-12 font-semibold text-muted"
                onClick={() => void repos.settings.update({ homeHintDismissed: true })}
              >
                {t('common.gotIt')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {recipes.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-card border border-dashed border-border p-6 text-center">
          <p className="font-semibold">{t('home.empty.title')}</p>
          <p className="text-muted">{t('home.empty.body')}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map(({ recipe, analysis }) => {
            const price =
              analysis.ok &&
              (analysis.current?.customerPrice ??
                (analysis.recommended.ok ? analysis.recommended.value.customerPrice : undefined));
            return (
              <li key={recipe.id}>
                <Link
                  href={`/p/${recipe.id}`}
                  className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4 hover:border-accent"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-lg font-semibold break-words">{recipe.name}</span>
                    {analysis.ok && analysis.current ? (
                      <StatusChip status={analysis.current.status} />
                    ) : null}
                  </div>
                  {recipe.priceAlert ? (
                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent">
                      <RefreshCw aria-hidden="true" size={14} />
                      {t('home.card.pricesChanged')}
                    </span>
                  ) : null}
                  {analysis.ok ? (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted tabular-nums">
                      <span>
                        {t('home.card.cost', {
                          value: formatMoney(analysis.cost.unitCost, currency, locale),
                        })}
                      </span>
                      {price ? (
                        <span>
                          {t(analysis.current ? 'home.card.price' : 'home.card.recommended', {
                            value: formatMoney(price, currency, locale),
                          })}
                        </span>
                      ) : null}
                      {!analysis.complete ? (
                        <span className="text-caution">{t('home.card.incomplete')}</span>
                      ) : null}
                    </div>
                  ) : (
                    <span className="text-sm text-danger">
                      {t(`errors.calc.${analysis.error.code}`)}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Screen>
  );
}
