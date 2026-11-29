import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDb, useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import { ingredientDisplayName, type IngredientRecord } from '../../data';
import { dec, parseUserNumber } from '../../domain';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { currencySymbol, formatMoney, formatQty } from '../../ui/format';
import { Screen } from '../../ui/Screen';
import { Sheet } from '../../ui/Sheet';
import { PackPriceFields, type PackPriceValue } from './PackPriceFields';

/**
 * Ingredients tab (basic, M3): list with pack price, tap to change the price.
 * Search, sorting, price history and the impact sheet come in M5.
 */
export function IngredientsScreen() {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const lang = useLanguage();
  const locale = useLocale();
  const settings = useSettings();
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]);
  const [editing, setEditing] = useState<IngredientRecord>();
  const [value, setValue] = useState<PackPriceValue>({ qty: '', unit: 'g', price: '' });
  const [errors, setErrors] = useState<{ qty?: string; price?: string }>({});

  if (!settings || !ingredients) return <Screen withTabBar>{null}</Screen>;

  const sorted = [...ingredients].sort((a, b) =>
    ingredientDisplayName(a, lang).localeCompare(ingredientDisplayName(b, lang), locale),
  );

  function open(ing: IngredientRecord) {
    setEditing(ing);
    setErrors({});
    setValue({ qty: ing.purchaseQty, unit: ing.purchaseUnit, price: ing.purchasePrice ?? '' });
  }

  async function save() {
    if (!editing) return;
    const price = value.price.trim() === '' ? undefined : parseUserNumber(value.price);
    const qty = parseUserNumber(value.qty);
    const next: typeof errors = {};
    if (value.price.trim() !== '' && (!price || price.lt(0))) next.price = t('errors.number');
    if (!qty || qty.lte(0)) next.qty = t('errors.positive');
    setErrors(next);
    if (next.price || next.qty || !qty) return;
    await repos.ingredients.update(editing.id, {
      purchaseQty: qty.toString(),
      purchaseUnit: value.unit,
      purchasePrice: price?.toString(),
    });
    analytics.track({ name: 'ingredient_price_updated' });
    setEditing(undefined);
  }

  return (
    <Screen title={t('pantry.title')} withTabBar>
      {sorted.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-card border border-dashed border-border p-6 text-center">
          <p className="font-semibold">{t('pantry.empty.title')}</p>
          <p className="text-muted">{t('pantry.empty.body')}</p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-card border border-border bg-surface">
          {sorted.map((ing) => (
            <li key={ing.id}>
              <button
                type="button"
                onClick={() => open(ing)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left"
              >
                <span className="font-medium break-words">{ingredientDisplayName(ing, lang)}</span>
                <span className="shrink-0 text-sm text-muted tabular-nums">
                  {ing.purchasePrice !== undefined
                    ? t('pantry.packPrice', {
                        price: formatMoney(dec(ing.purchasePrice), settings.currency, locale),
                        qty: formatQty(dec(ing.purchaseQty), locale),
                        unit: t(`units.${ing.purchaseUnit}`),
                      })
                    : t('pantry.noPrice')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={!!editing}
        title={editing ? ingredientDisplayName(editing, lang) : ''}
        onClose={() => setEditing(undefined)}
        closeLabel={t('common.cancel')}
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <PackPriceFields
            value={value}
            onChange={setValue}
            currencySymbol={currencySymbol(settings.currency, locale)}
            errors={errors}
            autoFocusPrice
          />
          <Button type="submit" block>
            {t('pantry.savePrice')}
          </Button>
        </form>
      </Sheet>
    </Screen>
  );
}
