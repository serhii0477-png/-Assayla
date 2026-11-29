import { useLiveQuery } from 'dexie-react-hooks';
import { Scale } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'wouter';
import { useAnalysis, useDb, useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import { ingredientDisplayName, type RecipeRecord } from '../../data';
import {
  costShares,
  dec,
  portionPrices,
  parseUserNumber,
  type CostBreakdown,
  type Dec,
  type Issue,
  type RecipeAnalysis,
} from '../../domain';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { currencySymbol, formatMoney, formatMoneyNumber, formatPercent } from '../../ui/format';
import { Illustration } from '../../ui/illustrations';
import { productLook, TONE_BG, type Tone } from '../../ui/look';
import { NumberField } from '../../ui/NumberField';
import { PortionFields } from './PortionFields';
import { StatusChip } from '../../ui/StatusChip';

function ResultNumber({
  label,
  value,
  currency,
  locale,
  hint,
  suffix,
  testId,
  tone,
  center = false,
  extra,
}: {
  label: string;
  value: Dec | null | undefined;
  currency: string;
  locale: string;
  hint: string;
  suffix?: string;
  testId: string;
  tone: Tone;
  center?: boolean;
  /** Second line under the number, e.g. "850 грн за кг · 85 грн за порцію". */
  extra?: string | undefined;
}) {
  const format = useCallback(
    (n: number) => formatMoneyNumber(n, currency, locale),
    [currency, locale],
  );
  return (
    <div
      className={[
        'min-w-0 rounded-card p-4 shadow-card',
        TONE_BG[tone],
        center ? 'pt-7 text-center' : '',
      ].join(' ')}
    >
      <div className={center ? 'text-lg font-extrabold' : 'text-sm font-bold'}>{label}</div>
      <div
        className="text-result font-black tracking-tight break-words tabular-nums"
        data-testid={testId}
      >
        {value ? (
          <AnimatedNumber
            text={formatMoney(value, currency, locale)}
            approx={Number(value.toFixed(2))}
            format={format}
          />
        ) : (
          '—'
        )}
        {value && suffix ? <span className="text-xl font-bold"> {suffix}</span> : null}
      </div>
      {extra ? (
        <p className="text-lg font-extrabold tabular-nums" data-testid={`${testId}-per`}>
          {extra}
        </p>
      ) : null}
      <p className="mt-1 text-sm opacity-80">{hint}</p>
    </div>
  );
}

const PARTS = [
  ['ingredients', 'peach'],
  ['packaging', 'mint'],
  ['time', 'lavender'],
  ['extras', 'butter'],
] as const;

/** "Where the money goes" in one unit: a pastel bar plus a legend in words (not colour alone). */
function BreakdownBar({
  cost,
  currency,
  locale,
}: {
  cost: CostBreakdown;
  currency: string;
  locale: string;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const total = cost.unitCost;
  if (total.lte(0)) return null;
  const shares = costShares(cost);
  const parts = PARTS.map(([key, tone]) => ({ key, tone, value: shares[key] })).filter((p) =>
    p.value.gt(0),
  );
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 px-1">
      <h2 id={titleId} className="text-sm font-bold text-muted">
        {t('result.breakdown.title')}
      </h2>
      <div
        className="flex h-4 w-full overflow-hidden rounded-full bg-surface-2 shadow-card"
        aria-hidden="true"
      >
        {parts.map((p) => (
          <span
            key={p.key}
            className={[TONE_BG[p.tone], 'h-full border-r-2 border-bg last:border-r-0'].join(' ')}
            style={{ width: `${p.value.div(total).times(100).toFixed(2)}%` }}
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2" data-testid={`share-${p.key}`}>
            <span
              aria-hidden="true"
              className={['h-3 w-3 shrink-0 rounded-full', TONE_BG[p.tone]].join(' ')}
            />
            <span className="min-w-0 flex-1 truncate">{t(`result.breakdown.${p.key}`)}</span>
            <span className="font-bold tabular-nums" title={formatMoney(p.value, currency, locale)}>
              {formatPercent(p.value.div(total), locale)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Missing prices first (most common), then other problems, in plain words (TZ §6). */
function IssuesNotice({ issues }: { issues: Issue[] }) {
  const { t } = useTranslation();
  const db = useDb();
  const lang = useLanguage();
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]) ?? [];
  const name = (id: string) => {
    const ing = ingredients.find((i) => i.id === id);
    return ing ? ingredientDisplayName(ing, lang) : '?';
  };
  const missing = issues.filter((i) => i.code === 'missing_price');
  const other = issues.filter((i) => i.code !== 'missing_price');
  return (
    <div role="note" className="flex flex-col gap-1 rounded-card bg-caution-soft p-4 text-caution">
      <p className="font-semibold">{t('result.incomplete.title')}</p>
      {missing.length ? (
        <p>
          {t('result.incomplete.missing', {
            names: missing.map((i) => ('ingredientId' in i ? name(i.ingredientId) : '')).join(', '),
          })}
        </p>
      ) : null}
      {other.map((i) => (
        <p key={`${i.code}-${'ingredientId' in i ? i.ingredientId : i.refId}`}>
          {t(`issues.${i.code}`, { name: 'ingredientId' in i ? name(i.ingredientId) : '' })}
        </p>
      ))}
    </div>
  );
}

export interface ResultViewProps {
  recipeId: string;
  /** Called once when the first complete-or-not result is visible (metric). */
  onShown?: (analysis: RecipeAnalysis) => void;
}

/**
 * The "wow" block (TZ §6 step 5): cost per item, recommended price, real pay per hour at the
 * current price, a verdict in words + colour + icon, and the "Your current price" field.
 */
export function ResultView({ recipeId, onShown }: ResultViewProps) {
  const db = useDb();
  const recipe = useLiveQuery(() => db.recipes.get(recipeId), [db, recipeId]);
  if (!recipe) return null;
  return <ResultBody key={recipe.id} recipe={recipe} onShown={onShown} />;
}

function ResultBody({
  recipe,
  onShown,
}: {
  recipe: RecipeRecord;
  onShown?: ((analysis: RecipeAnalysis) => void) | undefined;
}) {
  const { t } = useTranslation();
  const repos = useRepos();
  const locale = useLocale();
  const settings = useSettings();
  const recipeId = recipe.id;
  const [priceText, setPriceText] = useState(recipe.currentPrice ?? '');
  const analysis = useAnalysis(recipeId);

  useEffect(() => {
    if (analysis?.ok && onShown) onShown(analysis);
  }, [analysis?.ok]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Autosaves the current price as it is typed (TZ §6: no "Save" buttons inside editing). */
  function changePrice(text: string) {
    setPriceText(text);
    const parsed = text.trim() === '' ? undefined : parseUserNumber(text);
    if (text.trim() === '') {
      if (recipe.currentPrice !== undefined) {
        void repos.recipes.update(recipeId, { currentPrice: undefined });
      }
    } else if (parsed && parsed.gt(0) && parsed.toString() !== recipe.currentPrice) {
      void repos.recipes.update(recipeId, { currentPrice: parsed.toString() });
    }
  }

  if (!settings || !analysis) return null;
  if (!analysis.ok) {
    return (
      <p role="alert" className="rounded-card bg-danger-soft p-4 text-danger">
        {t(`errors.calc.${analysis.error.code}`)}
      </p>
    );
  }

  const { currency } = settings;
  const rec = analysis.recommended;
  const current = analysis.current;
  const look = productLook(recipe);
  const weight = recipe.unitWeightG ? dec(recipe.unitWeightG) : undefined;
  /** "850 грн за кг · 85 грн за порцію" for a price, when weight or portions are known. */
  const perLine = (price: Dec): string | undefined => {
    const p = portionPrices(price, weight, recipe.portionsPerUnit);
    const parts = [
      p.perKg ? t('result.perKg', { price: formatMoney(p.perKg, currency, locale) }) : undefined,
      p.perPortion
        ? t('result.perPortion', { price: formatMoney(p.perPortion, currency, locale) })
        : undefined,
    ].filter(Boolean);
    return parts.length ? parts.join(' · ') : undefined;
  };
  const hourly = current?.hourlyPay ?? (rec.ok ? rec.value.evaluation.hourlyPay : null);
  const perUnit = t('result.perUnit', {
    count: Number(recipe.yieldQty),
    unit: t(`units.${recipe.yieldUnit}`),
  });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{perUnit}</p>
      {!analysis.complete ? <IssuesNotice issues={analysis.issues} /> : null}

      <div className="flex flex-col gap-3" aria-live="polite">
        <div className="flex flex-col items-center">
          <Illustration
            name={look.illustration}
            size={96}
            className="relative z-10 -mb-6 text-text"
          />
          {rec.ok ? (
            <div className="w-full">
              <ResultNumber
                testId="recommended-price"
                tone="peach"
                center
                label={
                  analysis.complete
                    ? t('result.recommendedPrice')
                    : t('result.recommendedPriceDraft')
                }
                hint={t('result.recommendedPriceHint', { margin: settings.targetMarginPct })}
                extra={perLine(rec.value.customerPrice)}
                value={rec.value.customerPrice}
                currency={currency}
                locale={locale}
              />
            </div>
          ) : (
            <p role="alert" className="w-full rounded-card bg-danger-soft p-4 pt-7 text-danger">
              {t('errors.calc.margin_fee_too_high')}
            </p>
          )}
        </div>

        <BreakdownBar cost={analysis.cost} locale={locale} currency={currency} />

        <ResultNumber
          testId="unit-cost"
          tone="mint"
          label={t('result.unitCost')}
          hint={t('result.unitCostHint')}
          value={analysis.cost.unitCost}
          currency={currency}
          locale={locale}
        />
        <ResultNumber
          testId="hourly-pay"
          tone="lavender"
          label={current ? t('result.hourlyPay') : t('result.hourlyPayAtRecommended')}
          hint={t('result.hourlyPayHint')}
          value={hourly}
          suffix={`/ ${t('units.hour')}`}
          currency={currency}
          locale={locale}
        />
      </div>

      <NumberField
        label={t('result.currentPrice')}
        value={priceText}
        onChange={changePrice}
        suffix={currencySymbol(currency, locale)}
        hint={t('result.currentPriceHint')}
        enterKeyHint="done"
      />

      {current ? (
        <div className="flex flex-col gap-2" data-testid="verdict">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip status={current.status} />
            {current.margin ? (
              <span className="text-sm text-muted">
                {t('result.margin', { value: formatPercent(current.margin, locale) })}
              </span>
            ) : null}
          </div>
          <p className="text-lg font-semibold">
            {t(`result.verdict.${current.status}`, {
              price: formatMoney(current.customerPrice, currency, locale),
              target: settings.targetMarginPct,
            })}
          </p>
          {perLine(current.customerPrice) ? (
            <p className="font-semibold tabular-nums text-muted" data-testid="current-per">
              {perLine(current.customerPrice)}
            </p>
          ) : null}
          {current.hourlyBelowRate ? (
            <p className="text-danger">{t('result.hourlyBelowRate')}</p>
          ) : null}
        </div>
      ) : (
        <p className="text-muted">{t('result.enterCurrentPrice')}</p>
      )}

      <PortionToggle recipe={recipe} />

      {!analysis.complete ? (
        <Link href={`/p/${recipeId}/prices`} className="min-h-12 py-3 font-semibold text-accent">
          {t('result.enterMissingPrices')}
        </Link>
      ) : null}
    </div>
  );
}

/** "Sell by weight or by the slice?" — reveals weight/portion fields (open when already set). */
function PortionToggle({ recipe }: { recipe: RecipeRecord }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(
    recipe.unitWeightG !== undefined || recipe.portionsPerUnit !== undefined,
  );
  if (open) {
    return (
      <div className="rounded-card bg-surface p-4 shadow-card">
        <PortionFields recipe={recipe} />
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="flex min-h-12 items-center gap-2 rounded-card bg-butter px-4 py-3 text-left font-bold"
    >
      <Scale aria-hidden="true" size={20} className="shrink-0" />
      {t('result.addWeight')}
    </button>
  );
}
