import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb, ListOrdered, Plus, RefreshCw } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'wouter';
import { useCalcContext, useDb, useLocale, useRepos, useSettings } from '../../app/hooks';
import { useProGate } from '../../app/pro';
import { FREE_LIMITS } from '../../config';
import { analyzeRecipe, type Dec, type MarginStatus } from '../../domain';
import { Button } from '../../ui/Button';
import { formatMoney, formatPercent, formatWholePercent } from '../../ui/format';
import { Illustration, Wordmark } from '../../ui/illustrations';
import { productLook, TONE_BG } from '../../ui/look';
import { Screen } from '../../ui/Screen';
import { CostTrendCard, ReminderPrompt } from '../reminders/Reminders';
import { StatusChip } from '../../ui/StatusChip';

const HEART_STROKE: Record<MarginStatus, string> = {
  good: 'text-good',
  caution: 'text-caution',
  loss: 'text-danger',
};

/** Margin inside a little heart (variant 3). Colour follows the status; the word is on the chip. */
function MarginHeart({
  margin,
  status,
  locale,
  label,
}: {
  margin: Dec;
  status: MarginStatus;
  locale: string;
  label: string;
}) {
  return (
    <span
      className="relative inline-flex h-10 w-11 shrink-0 items-center justify-center"
      title={label}
    >
      <svg
        viewBox="0 0 44 40"
        className={['absolute inset-0 h-full w-full', HEART_STROKE[status]].join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <path d="M22 37S3 26 3 13.5C3 8 7.3 3.5 12.6 3.5c4 0 7.4 2.4 9.4 5.6 2-3.2 5.4-5.6 9.4-5.6C36.7 3.5 41 8 41 13.5 41 26 22 37 22 37Z" />
      </svg>
      <span className="relative -mt-1 text-[0.7rem] font-extrabold tabular-nums">
        <span className="sr-only">{label}</span>
        <span aria-hidden="true">{formatWholePercent(margin, locale)}</span>
      </span>
    </span>
  );
}

/** Products (home, TZ §6): greeting, pastel cards with price and margin, "+ New product". */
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
  const name = settings.userName?.trim();

  function newProduct() {
    // Free: up to 3 products (TZ §8 trigger 1). Existing products always keep working.
    if (recipes && recipes.length >= FREE_LIMITS.products && !gate('product_limit')) return;
    navigate('/start');
  }

  return (
    <Screen
      withTabBar
      footer={
        <Button block onClick={newProduct}>
          <Plus aria-hidden="true" size={20} strokeWidth={2.5} />
          {t('home.newProduct')}
        </Button>
      }
    >
      <header className="relative flex flex-col items-center gap-3 pt-2">
        <Wordmark />
        {recipes.length ? (
          <button
            type="button"
            onClick={() => gate('price_list') && navigate('/pricelist')}
            aria-label={t('priceList.open')}
            title={t('priceList.open')}
            className="absolute top-1 right-0 flex h-12 w-12 items-center justify-center rounded-full text-text hover:bg-surface-2"
          >
            <ListOrdered aria-hidden="true" size={22} />
          </button>
        ) : null}
        <div className="flex w-full items-end justify-between gap-2">
          <div className="flex flex-col">
            <h1 className="text-[2rem] leading-tight font-black break-words">
              {name ? t('home.greeting', { name }) : t('home.greetingNoName')}
            </h1>
            {recipes.length ? (
              <p className="font-semibold text-muted">
                {t('home.count', { count: recipes.length })}
              </p>
            ) : null}
          </div>
          <Illustration name="cupcake" size={48} className="shrink-0 text-text" />
        </div>
      </header>

      {!settings.homeHintDismissed && recipes.length > 0 ? (
        <div role="note" className="flex gap-3 rounded-card bg-surface p-4 shadow-card">
          <Lightbulb aria-hidden="true" className="mt-0.5 shrink-0 text-accent" size={22} />
          <div className="flex flex-1 flex-col gap-2">
            <p>{t('home.hint')}</p>
            <div className="flex flex-wrap gap-x-4">
              <Link href="/ingredients" className="min-h-12 py-3 font-bold text-accent">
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

      <ReminderPrompt productCount={recipes.length} />
      {recipes.length ? <CostTrendCard recipes={recipes} /> : null}

      {recipes.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-card bg-surface p-6 text-center shadow-card">
          <Illustration name="cake" size={72} className="text-text" />
          <p className="text-lg font-extrabold">{t('home.empty.title')}</p>
          <p className="text-muted">{t('home.empty.body')}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {rows.map(({ recipe, analysis }) => {
            const look = productLook(recipe);
            const evaluation =
              analysis.ok &&
              (analysis.current ??
                (analysis.recommended.ok ? analysis.recommended.value.evaluation : undefined));
            const price = evaluation ? evaluation.customerPrice : undefined;
            return (
              <li key={recipe.id} className="min-w-0">
                <Link
                  href={`/p/${recipe.id}`}
                  className={[
                    'flex h-full flex-col items-center gap-2 rounded-card p-3 pt-4 text-center shadow-card',
                    'transition-transform hover:-translate-y-0.5 active:translate-y-0',
                    TONE_BG[look.tone],
                  ].join(' ')}
                >
                  <Illustration name={look.illustration} size={64} className="text-text" />
                  <span className="line-clamp-2 text-base leading-snug font-extrabold break-words">
                    {recipe.name}
                  </span>
                  {recipe.priceAlert ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface/80 px-2.5 py-0.5 text-xs font-bold text-accent">
                      <RefreshCw aria-hidden="true" size={12} />
                      {t('home.card.pricesChanged')}
                    </span>
                  ) : null}
                  {analysis.ok ? (
                    <>
                      <div className="mt-auto flex w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
                        {price && price.gt(0) ? (
                          <span className="text-lg font-extrabold tabular-nums">
                            {formatMoney(price, currency, locale)}
                          </span>
                        ) : null}
                        {evaluation && evaluation.margin ? (
                          <MarginHeart
                            margin={evaluation.margin}
                            status={evaluation.status}
                            locale={locale}
                            label={t('home.card.margin', {
                              value: formatPercent(evaluation.margin, locale),
                            })}
                          />
                        ) : null}
                      </div>
                      <span className="text-xs text-muted tabular-nums">
                        {analysis.current
                          ? t('home.card.cost', {
                              value: formatMoney(analysis.cost.unitCost, currency, locale),
                            })
                          : t('result.recommendedPrice')}
                      </span>
                      {analysis.current ? <StatusChip status={analysis.current.status} /> : null}
                      {!analysis.complete ? (
                        <span className="text-xs font-bold text-caution">
                          {t('home.card.incomplete')}
                        </span>
                      ) : null}
                    </>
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
