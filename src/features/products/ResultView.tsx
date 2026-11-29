import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'wouter';
import { useAnalysis, useDb, useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import { ingredientDisplayName, type RecipeRecord } from '../../data';
import { parseUserNumber, type Dec, type Issue, type RecipeAnalysis } from '../../domain';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { currencySymbol, formatMoney, formatMoneyNumber, formatPercent } from '../../ui/format';
import { NumberField } from '../../ui/NumberField';
import { StatusChip } from '../../ui/StatusChip';

function ResultNumber({
  label,
  value,
  currency,
  locale,
  hint,
  suffix,
  testId,
}: {
  label: string;
  value: Dec | null | undefined;
  currency: string;
  locale: string;
  hint: string;
  suffix?: string;
  testId: string;
}) {
  const format = useCallback(
    (n: number) => formatMoneyNumber(n, currency, locale),
    [currency, locale],
  );
  return (
    <div className="min-w-0">
      <div className="text-sm font-medium text-muted">{label}</div>
      <div
        className="text-result font-bold tracking-tight break-words tabular-nums"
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
        {value && suffix ? (
          <span className="text-xl font-semibold text-muted"> {suffix}</span>
        ) : null}
      </div>
      <p className="mt-1 text-sm text-muted">{hint}</p>
    </div>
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
  const hourly = current?.hourlyPay ?? (rec.ok ? rec.value.evaluation.hourlyPay : null);
  const perUnit = t('result.perUnit', {
    count: Number(recipe.yieldQty),
    unit: t(`units.${recipe.yieldUnit}`),
  });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{perUnit}</p>
      {!analysis.complete ? <IssuesNotice issues={analysis.issues} /> : null}

      <div className="flex flex-col gap-5 rounded-card bg-surface-2 p-4" aria-live="polite">
        <ResultNumber
          testId="unit-cost"
          label={t('result.unitCost')}
          hint={t('result.unitCostHint')}
          value={analysis.cost.unitCost}
          currency={currency}
          locale={locale}
        />
        {rec.ok ? (
          <ResultNumber
            testId="recommended-price"
            label={
              analysis.complete ? t('result.recommendedPrice') : t('result.recommendedPriceDraft')
            }
            hint={t('result.recommendedPriceHint', { margin: settings.targetMarginPct })}
            value={rec.value.customerPrice}
            currency={currency}
            locale={locale}
          />
        ) : (
          <p role="alert" className="text-danger">
            {t('errors.calc.margin_fee_too_high')}
          </p>
        )}
        <ResultNumber
          testId="hourly-pay"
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
          {current.hourlyBelowRate ? (
            <p className="text-danger">{t('result.hourlyBelowRate')}</p>
          ) : null}
        </div>
      ) : (
        <p className="text-muted">{t('result.enterCurrentPrice')}</p>
      )}

      {!analysis.complete ? (
        <Link href={`/p/${recipeId}/prices`} className="min-h-12 py-3 font-semibold text-accent">
          {t('result.enterMissingPrices')}
        </Link>
      ) : null}
    </div>
  );
}
