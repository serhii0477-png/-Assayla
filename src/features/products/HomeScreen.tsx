import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb, ListOrdered, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'wouter';
import { useCalcContext, useDb, useLocale, useRepos, useSettings } from '../../app/hooks';
import { useProGate } from '../../app/pro';
import { FREE_LIMITS } from '../../config';
import { analyzeRecipe } from '../../domain';
import { Button } from '../../ui/Button';
import { Illustration, Wordmark } from '../../ui/illustrations';
import { Screen } from '../../ui/Screen';
import { CostTrendCard, ReminderPrompt } from '../reminders/Reminders';
import { HomeProducts, HomeViewBar } from './HomeProducts';
import type { HomeView, TileSize } from './home-view';

/**
 * Products (home, TZ §6): greeting, products with price and margin — as picture tiles (3 sizes,
 * pinch to resize), a list or a table — and "+ New product".
 */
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
  // Shown at once (quick double taps step twice); saved to Settings in the background.
  const [chosenView, setChosenView] = useState<HomeView>();
  const [chosenSize, setChosenSize] = useState<TileSize>();

  const rows = useMemo(() => {
    if (!ctx || !recipes) return [];
    return recipes.map((r) => ({ recipe: r, analysis: analyzeRecipe(r.id, ctx) }));
  }, [ctx, recipes]);

  if (!settings || !recipes) return <Screen withTabBar>{null}</Screen>;
  const { currency } = settings;
  const name = settings.userName?.trim();
  const view = chosenView ?? settings.homeView ?? 'tiles';
  const size = chosenSize ?? settings.homeTileSize ?? 'm';
  const setSize = (homeTileSize: TileSize) => {
    setChosenSize(homeTileSize);
    void repos.settings.update({ homeTileSize });
  };
  const setView = (homeView: HomeView) => {
    setChosenView(homeView);
    void repos.settings.update({ homeView });
  };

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
        <>
          <HomeViewBar view={view} size={size} onView={setView} onSize={setSize} />
          <HomeProducts
            rows={rows}
            view={view}
            size={size}
            currency={currency}
            locale={locale}
            onSize={setSize}
          />
        </>
      )}
    </Screen>
  );
}
