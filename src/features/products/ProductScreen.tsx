import { useLiveQuery } from 'dexie-react-hooks';
import { Copy, MoreVertical, Scale, Share2, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useAnalysis, useDb, useLocale, useRepos, useSettings } from '../../app/hooks';
import { useProGate } from '../../app/pro';
import { FREE_LIMITS } from '../../config';
import { clearPriceAlerts, type RecipeRecord } from '../../data';
import { dec, parseUserNumber, roundMoney, type Dec, type RecipeAnalysis } from '../../domain';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { Button } from '../../ui/Button';
import { currencySymbol, formatMoney, formatMoneyNumber, formatPercent } from '../../ui/format';
import { NumberField } from '../../ui/NumberField';
import { Screen } from '../../ui/Screen';
import { Sheet } from '../../ui/Sheet';
import { Slider } from '../../ui/Slider';
import { StatusChip } from '../../ui/StatusChip';
import { showToast } from '../../ui/toast';
import { ScaleSheet } from './ScaleSheet';
import { ChannelSection, CostsSection, LinesSection, TimeSection, WhatIfSection } from './sections';

/** Product details (TZ §6): pinned numbers, current price, target margin; sections; menu. */
export function ProductScreen({ recipeId }: { recipeId: string }) {
  const db = useDb();
  const recipe = useLiveQuery(() => db.recipes.get(recipeId), [db, recipeId]);
  const analysis = useAnalysis(recipeId);
  const settings = useSettings();
  if (!recipe || !analysis || !settings) return <Screen>{null}</Screen>;
  return <ProductEditor recipe={recipe} analysis={analysis} />;
}

function Number3({
  label,
  value,
  suffix,
  testId,
}: {
  label: string;
  value: Dec | null | undefined;
  suffix?: string;
  testId: string;
}) {
  const settings = useSettings();
  const locale = useLocale();
  const currency = settings?.currency ?? 'USD';
  const format = useCallback(
    (n: number) => formatMoneyNumber(n, currency, locale),
    [currency, locale],
  );
  return (
    <div className="min-w-0 flex-1">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="text-xl font-bold break-words tabular-nums" data-testid={testId}>
        {value ? (
          <AnimatedNumber
            text={formatMoney(value, currency, locale)}
            approx={Number(value.toFixed(2))}
            format={format}
          />
        ) : (
          '—'
        )}
        {value && suffix ? <span className="text-sm font-medium text-muted">{suffix}</span> : null}
      </div>
    </div>
  );
}

function ProductEditor({
  recipe,
  analysis,
}: {
  recipe: RecipeRecord;
  analysis: ReturnType<typeof useAnalysis>;
}) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const repos = useRepos();
  const locale = useLocale();
  const settings = useSettings();
  const gate = useProGate();
  const [menu, setMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [scale, setScale] = useState(false);
  const [priceText, setPriceText] = useState(recipe.currentPrice ?? '');

  if (!settings || !analysis) return null;

  function changePrice(text: string) {
    setPriceText(text);
    const parsed = text.trim() === '' ? undefined : parseUserNumber(text);
    if (text.trim() === '') {
      if (recipe.currentPrice !== undefined)
        void repos.recipes.update(recipe.id, { currentPrice: undefined });
    } else if (parsed && parsed.gt(0) && parsed.toString() !== recipe.currentPrice) {
      void repos.recipes.update(recipe.id, { currentPrice: parsed.toString() });
    }
  }

  async function duplicate() {
    setMenu(false);
    if ((await repos.recipes.count()) >= FREE_LIMITS.products && !gate('product_limit')) return;
    const copy = await repos.recipes.duplicate(
      recipe.id,
      t('editor.menu.copyName', { name: recipe.name }),
    );
    navigate(`/p/${copy.id}`);
  }

  /** "Only the product" keeps ingredient prices; "everything" removes its own ingredients too. */
  async function remove(withIngredients: boolean) {
    setConfirmDelete(false);
    const removed = withIngredients
      ? await repos.recipes.removeWithIngredients(recipe.id)
      : await repos.recipes.remove(recipe.id);
    navigate('/', { replace: true });
    if (removed) {
      showToast({
        message: t('editor.menu.deleted', { name: recipe.name }),
        actionLabel: t('common.undo'),
        onAction: () => void repos.recipes.restore(removed),
      });
    }
  }

  function openSection(id: string) {
    const el = document.getElementById(id);
    if (el instanceof HTMLDetailsElement) {
      el.open = true;
      el.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
  }

  const globalMargin = settings.targetMarginPct;
  const margin = recipe.targetMarginPct ?? globalMargin;

  return (
    <Screen
      title={recipe.name}
      onBack={() => navigate('/')}
      backLabel={t('nav.products')}
      footer={
        <Button block onClick={() => navigate(`/p/${recipe.id}/card`)}>
          <Share2 aria-hidden="true" size={20} />
          {t('card.open')}
        </Button>
      }
      actions={
        <button
          type="button"
          aria-label={t('editor.menu.open')}
          onClick={() => setMenu(true)}
          className="flex h-12 w-12 items-center justify-center rounded-xl text-accent"
        >
          <MoreVertical aria-hidden="true" />
        </button>
      }
    >
      {recipe.priceAlert && analysis.ok ? (
        <PriceAlertBanner recipe={recipe} analysis={analysis} />
      ) : null}
      {analysis.ok ? (
        <Summary recipe={recipe} analysis={analysis} />
      ) : (
        <p role="alert" className="rounded-card bg-danger-soft p-4 text-danger">
          {t(`errors.calc.${analysis.error.code}`)}
        </p>
      )}

      <NumberField
        label={t('result.currentPrice')}
        value={priceText}
        onChange={changePrice}
        suffix={currencySymbol(settings.currency, locale)}
        hint={t('result.currentPriceHint')}
        enterKeyHint="done"
      />
      <Slider
        label={t('editor.margin.label')}
        value={margin}
        min={0}
        max={80}
        step={1}
        valueText={`${margin}%`}
        hint={
          recipe.targetMarginPct === undefined
            ? t('editor.margin.fromSettings')
            : t('editor.margin.custom', { value: globalMargin })
        }
        onChange={(v) => void repos.recipes.update(recipe.id, { targetMarginPct: v })}
      />

      {analysis.ok ? (
        <div className="flex flex-col gap-3">
          <LinesSection recipe={recipe} analysis={analysis} target="lines" open />
          <LinesSection recipe={recipe} analysis={analysis} target="packaging" />
          <TimeSection recipe={recipe} analysis={analysis} />
          <CostsSection recipe={recipe} analysis={analysis} onOpenSection={openSection} />
          <ChannelSection recipe={recipe} />
          <WhatIfSection recipe={recipe} />
        </div>
      ) : null}

      <Sheet
        open={menu}
        title={recipe.name}
        onClose={() => setMenu(false)}
        closeLabel={t('common.cancel')}
      >
        <ul className="flex flex-col">
          {[
            {
              key: 'dup',
              Icon: Copy,
              label: t('editor.menu.duplicate'),
              run: () => void duplicate(),
            },
            {
              key: 'scale',
              Icon: Scale,
              label: t('editor.menu.scale'),
              run: () => {
                setMenu(false);
                setScale(true);
              },
            },
            {
              key: 'del',
              Icon: Trash2,
              label: t('editor.menu.delete'),
              run: () => {
                setMenu(false);
                setConfirmDelete(true);
              },
            },
          ].map(({ key, Icon, label, run }) => (
            <li key={key}>
              <button
                type="button"
                onClick={run}
                className={[
                  'flex min-h-14 w-full items-center gap-3 text-left text-base',
                  key === 'del' ? 'text-danger' : '',
                ].join(' ')}
              >
                <Icon aria-hidden="true" size={22} />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
      <ScaleSheet recipe={recipe} open={scale} onClose={() => setScale(false)} />
      <Sheet
        open={confirmDelete}
        title={t('editor.delete.title', { name: recipe.name })}
        onClose={() => setConfirmDelete(false)}
        closeLabel={t('common.cancel')}
      >
        <div className="flex flex-col gap-1">
          <Button block variant="secondary" onClick={() => void remove(false)}>
            {t('editor.delete.onlyProduct')}
          </Button>
          <p className="px-2 text-sm text-muted">{t('editor.delete.onlyProductHint')}</p>
        </div>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => void remove(true)}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-danger-soft px-6 text-base font-bold text-danger"
          >
            {t('editor.delete.everything')}
          </button>
          <p className="px-2 text-sm text-muted">{t('editor.delete.everythingHint')}</p>
        </div>
      </Sheet>
    </Screen>
  );
}

/** "Ingredient prices changed" (TZ §7 feature 2) — cost before → now, update the price, dismiss. */
function PriceAlertBanner({
  recipe,
  analysis,
}: {
  recipe: RecipeRecord;
  analysis: RecipeAnalysis;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const settings = useSettings();
  const locale = useLocale();
  if (!settings || !recipe.priceAlert) return null;
  const money = (v: Dec) => formatMoney(v, settings.currency, locale);
  const rec = analysis.recommended;
  const newPrice = rec.ok ? roundMoney(rec.value.customerPrice, settings.currency) : undefined;
  const canUpdate =
    newPrice && recipe.currentPrice !== undefined && newPrice.toString() !== recipe.currentPrice;
  return (
    <div role="status" className="flex flex-col gap-2 rounded-card bg-accent-soft p-4">
      <p className="font-semibold">
        {t('editor.alert.text', {
          before: money(dec(recipe.priceAlert.unitCostBefore)),
          now: money(analysis.cost.unitCost),
        })}
      </p>
      <div className="flex flex-wrap gap-2">
        {canUpdate ? (
          <Button
            variant="primary"
            onClick={() => {
              void repos.recipes.update(recipe.id, { currentPrice: newPrice.toString() });
              void clearPriceAlerts(db, [recipe.id]);
            }}
          >
            {t('impact.updatePrice', { price: money(newPrice) })}
          </Button>
        ) : null}
        <Button variant="ghost" onClick={() => void clearPriceAlerts(db, [recipe.id])}>
          {t('common.gotIt')}
        </Button>
      </div>
    </div>
  );
}

/** Pinned block with the three numbers and the status (TZ §6). */
function Summary({ recipe, analysis }: { recipe: RecipeRecord; analysis: RecipeAnalysis }) {
  const { t } = useTranslation();
  const settings = useSettings();
  const locale = useLocale();
  if (!settings) return null;
  const rec = analysis.recommended;
  const current = analysis.current;
  const hourly = current?.hourlyPay ?? (rec.ok ? rec.value.evaluation.hourlyPay : null);
  return (
    <div
      className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 border-b border-border bg-bg/95 px-4 py-3 backdrop-blur"
      aria-live="polite"
    >
      <div className="flex gap-3">
        <Number3 testId="unit-cost" label={t('result.unitCost')} value={analysis.cost.unitCost} />
        <Number3
          testId="recommended-price"
          label={t('editor.summary.price')}
          value={rec.ok ? rec.value.customerPrice : null}
        />
        <Number3
          testId="hourly-pay"
          label={current ? t('editor.summary.hourly') : t('editor.summary.hourlyAtRecommended')}
          value={hourly}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {current ? (
          <>
            <StatusChip status={current.status} />
            {current.margin ? (
              <span className="text-muted">
                {t('result.margin', { value: formatPercent(current.margin, locale) })}
              </span>
            ) : null}
            {current.hourlyBelowRate ? (
              <span className="text-danger">{t('result.hourlyBelowRate')}</span>
            ) : null}
          </>
        ) : null}
        {!analysis.complete ? (
          <span className="text-caution">{t('home.card.incomplete')}</span>
        ) : null}
        {!rec.ok ? (
          <span className="text-danger">{t('errors.calc.margin_fee_too_high')}</span>
        ) : null}
      </div>
      <p className="text-xs text-muted">
        {t('result.perUnit', {
          count: Number(recipe.yieldQty),
          unit: t(`units.${recipe.yieldUnit}`),
        })}
      </p>
    </div>
  );
}
