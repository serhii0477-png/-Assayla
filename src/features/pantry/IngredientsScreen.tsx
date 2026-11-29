import { useLiveQuery } from 'dexie-react-hooks';
import { RefreshCw, Search } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useDb, useLanguage, useLocale, useSettings } from '../../app/hooks';
import { ingredientDisplayName, libraryItem, type IngredientRecord } from '../../data';
import { dec, pricePerBasis, type ImpactRow } from '../../domain';
import { Button } from '../../ui/Button';
import { formatMoney } from '../../ui/format';
import { Screen } from '../../ui/Screen';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { ImpactSheet } from './ImpactSheet';
import { IngredientSheet } from './IngredientSheet';
import { relativeDays, STALE_DAYS } from './time';

type Sort = 'name' | 'stale';

/** Ingredients (TZ §6): search, price per kg/l/piece, last update, "not updated for a while". */
export function IngredientsScreen() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const db = useDb();
  const lang = useLanguage();
  const locale = useLocale();
  const settings = useSettings();
  const searchId = useId();
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('name');
  const [editingId, setEditingId] = useState<string>();
  const [impact, setImpact] = useState<ImpactRow[]>();

  const list = useMemo(() => {
    if (!ingredients) return [];
    const q = query.trim().toLowerCase();
    const matches = (i: IngredientRecord) => {
      if (!q) return true;
      const lib = libraryItem(i.seedKey);
      const names = [
        ingredientDisplayName(i, lang),
        i.name,
        ...(lib ? [lib.names.en, lib.names.uk] : []),
      ];
      return names.some((n) => n.toLowerCase().includes(q));
    };
    const filtered = ingredients.filter(matches);
    return filtered.sort((a, b) => {
      if (sort === 'stale') {
        // No price first, then the oldest update.
        const ap = a.purchasePrice === undefined ? 0 : 1;
        const bp = b.purchasePrice === undefined ? 0 : 1;
        return ap - bp || a.updatedAt.localeCompare(b.updatedAt);
      }
      return ingredientDisplayName(a, lang).localeCompare(ingredientDisplayName(b, lang), locale);
    });
  }, [ingredients, query, sort, lang, locale]);

  if (!settings || !ingredients) return <Screen withTabBar>{null}</Screen>;
  const editing = ingredients.find((i) => i.id === editingId);
  const cupMl = dec(settings.cupMl);

  return (
    <Screen
      title={t('pantry.title')}
      withTabBar
      footer={
        ingredients.length ? (
          <Button block onClick={() => navigate('/ingredients/update')}>
            <RefreshCw aria-hidden="true" size={20} />
            {t('pantry.updatePrices')}
          </Button>
        ) : undefined
      }
    >
      {ingredients.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-card border border-dashed border-border p-6 text-center">
          <p className="font-semibold">{t('pantry.empty.title')}</p>
          <p className="text-muted">{t('pantry.empty.body')}</p>
        </div>
      ) : (
        <>
          <div className="flex min-h-12 items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:outline-3 focus-within:outline-accent">
            <Search aria-hidden="true" size={20} className="text-muted" />
            <label htmlFor={searchId} className="sr-only">
              {t('pantry.search')}
            </label>
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('pantry.search')}
              className="min-h-12 min-w-0 flex-1 bg-transparent py-2 text-base outline-none focus-visible:outline-none"
            />
          </div>
          <SegmentedControl<Sort>
            label={t('pantry.sort.label')}
            value={sort}
            options={[
              { value: 'name', label: t('pantry.sort.name') },
              { value: 'stale', label: t('pantry.sort.stale') },
            ]}
            onChange={setSort}
          />
          {list.length === 0 ? (
            <p className="text-muted">{t('pantry.nothingFound')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-card border border-border bg-surface">
              {list.map((ing) => {
                const per = pricePerBasis(
                  ing.purchasePrice ? dec(ing.purchasePrice) : undefined,
                  dec(ing.purchaseQty),
                  ing.purchaseUnit,
                  cupMl,
                );
                const days = relativeDays(ing.updatedAt);
                const stale = ing.purchasePrice !== undefined && days >= STALE_DAYS;
                return (
                  <li key={ing.id}>
                    <button
                      type="button"
                      onClick={() => setEditingId(ing.id)}
                      className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="font-medium break-words">
                          {ingredientDisplayName(ing, lang)}
                        </span>
                        <span
                          className={['text-sm', stale ? 'text-caution' : 'text-muted'].join(' ')}
                        >
                          {ing.purchasePrice === undefined
                            ? t('pantry.noPrice')
                            : t('pantry.updated', { when: formatRelative(days, locale) })}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-sm tabular-nums">
                        {per
                          ? t('pantry.perBasisShort', {
                              price: formatMoney(per.value, settings.currency, locale),
                              basis: t(`pantry.basis.${per.basis}`),
                            })
                          : '—'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <IngredientSheet
        ingredient={editing}
        onClose={() => setEditingId(undefined)}
        onImpact={(rows) => {
          setEditingId(undefined);
          setImpact(rows);
        }}
      />
      <ImpactSheet rows={impact} onClose={() => setImpact(undefined)} />
    </Screen>
  );
}

function formatRelative(days: number, locale: string): string {
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-days, 'day');
}
