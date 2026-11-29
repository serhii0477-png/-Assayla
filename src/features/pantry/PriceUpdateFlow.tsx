import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Redirect, useLocation } from 'wouter';
import { useDb, useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import { ingredientDisplayName, markImpact, type IngredientRecord } from '../../data';
import { dec, parseUserNumber, type ImpactRow } from '../../domain';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { currencySymbol, formatMoney, formatQty } from '../../ui/format';
import { Screen } from '../../ui/Screen';
import { ImpactSheet } from './ImpactSheet';
import { PackPriceFields, type PackPriceValue } from './PackPriceFields';
import { relativeDays } from './time';

/**
 * Sequential price update (TZ §6 "Ingredients → Update prices"): one ingredient per screen,
 * oldest first. "Same price" confirms it (moves its date). At the end the impact sheet shows
 * what all the changes did to the products.
 */
export function PriceUpdateFlow() {
  const db = useDb();
  const [session, setSession] = useState<{ before: IngredientRecord[]; queue: string[] }>();

  useEffect(() => {
    let cancelled = false;
    void db.ingredients.toArray().then((all) => {
      if (cancelled) return;
      const queue = [...all]
        .sort((a, b) => {
          const ap = a.purchasePrice === undefined ? 0 : 1;
          const bp = b.purchasePrice === undefined ? 0 : 1;
          return ap - bp || a.updatedAt.localeCompare(b.updatedAt);
        })
        .map((i) => i.id);
      setSession({ before: all, queue });
    });
    return () => {
      cancelled = true;
    };
  }, [db]);

  if (!session) return <Screen>{null}</Screen>;
  return <Flow before={session.before} queue={session.queue} />;
}

function Flow({ before, queue }: { before: IngredientRecord[]; queue: string[] }) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const db = useDb();
  const [index, setIndex] = useState(0);
  const [impact, setImpact] = useState<ImpactRow[]>();
  const [finished, setFinished] = useState(false);

  async function finish() {
    const rows = await markImpact(db, before);
    setFinished(true);
    if (rows.length) setImpact(rows);
    else navigate('/ingredients', { replace: true });
  }

  const id = queue[index];
  const ingredient = before.find((i) => i.id === id);

  if (!finished && !ingredient) return <Redirect to="/ingredients" replace />;
  if (finished || !ingredient) {
    return (
      <Screen title={t('pantry.flow.title')}>
        {finished ? <p className="text-muted">{t('pantry.flow.done')}</p> : null}
        <ImpactSheet
          rows={impact}
          onClose={() => {
            setImpact(undefined);
            navigate('/ingredients', { replace: true });
          }}
        />
      </Screen>
    );
  }

  return (
    <Step
      key={ingredient.id}
      ingredient={ingredient}
      step={index + 1}
      total={queue.length}
      onNext={() => (index + 1 < queue.length ? setIndex(index + 1) : void finish())}
      onBack={() => (index > 0 ? setIndex(index - 1) : history.back())}
      onFinish={() => void finish()}
    />
  );
}

function Step({
  ingredient,
  step,
  total,
  onNext,
  onBack,
  onFinish,
}: {
  ingredient: IngredientRecord;
  step: number;
  total: number;
  onNext: () => void;
  onBack: () => void;
  onFinish: () => void;
}) {
  const { t } = useTranslation();
  const repos = useRepos();
  const lang = useLanguage();
  const locale = useLocale();
  const settings = useSettings();
  const [value, setValue] = useState<PackPriceValue>({
    qty: ingredient.purchaseQty,
    unit: ingredient.purchaseUnit,
    price: ingredient.purchasePrice ?? '',
  });
  const [errors, setErrors] = useState<{ qty?: string; price?: string }>({});
  const [busy, setBusy] = useState(false);
  if (!settings) return null;

  const unchanged =
    value.price === (ingredient.purchasePrice ?? '') &&
    value.qty === ingredient.purchaseQty &&
    value.unit === ingredient.purchaseUnit;

  async function next() {
    if (busy) return;
    if (value.price.trim() === '' && ingredient.purchasePrice === undefined) {
      onNext();
      return;
    }
    const price = parseUserNumber(value.price);
    const qty = parseUserNumber(value.qty);
    const e: typeof errors = {};
    if (!price || price.lt(0)) e.price = t('errors.number');
    if (!qty || qty.lte(0)) e.qty = t('errors.positive');
    setErrors(e);
    if (e.price || e.qty || !price || !qty) return;
    setBusy(true);
    try {
      // Unchanged = "same price": only the date moves (no history point).
      await repos.ingredients.update(
        ingredient.id,
        unchanged
          ? {}
          : {
              purchasePrice: price.toString(),
              purchaseQty: qty.toString(),
              purchaseUnit: value.unit,
            },
      );
      if (!unchanged) analytics.track({ name: 'ingredient_price_updated' });
      onNext();
    } finally {
      setBusy(false);
    }
  }

  const name = ingredientDisplayName(ingredient, lang);
  const days = relativeDays(ingredient.updatedAt);
  return (
    <Screen
      eyebrow={t('onboarding.prices.progress', { current: step, total })}
      title={t('pantry.flow.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      footer={
        <>
          <Button block onClick={() => void next()} disabled={busy}>
            {unchanged && ingredient.purchasePrice !== undefined
              ? t('pantry.flow.same')
              : t('common.next')}
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={onNext} disabled={busy}>
              {t('common.skip')}
            </Button>
            <Button variant="ghost" className="flex-1" onClick={onFinish} disabled={busy}>
              {t('pantry.flow.finish')}
            </Button>
          </div>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
      >
        <h2 className="text-xl font-bold">{t('onboarding.prices.question', { name })}</h2>
        {ingredient.purchasePrice !== undefined ? (
          <p className="text-sm text-muted tabular-nums">
            {t('pantry.flow.was', {
              price: formatMoney(dec(ingredient.purchasePrice), settings.currency, locale),
              qty: formatQty(dec(ingredient.purchaseQty), locale),
              unit: t(`units.${ingredient.purchaseUnit}`),
              when: new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-days, 'day'),
            })}
          </p>
        ) : null}
        <PackPriceFields
          value={value}
          onChange={setValue}
          currencySymbol={currencySymbol(settings.currency, locale)}
          errors={errors}
          autoFocusPrice
        />
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Screen>
  );
}
