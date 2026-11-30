import { useLiveQuery } from 'dexie-react-hooks';
import { BellRing, TrendingDown, TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'wouter';
import {
  useCalcContext,
  useDb,
  useLanguage,
  useLocale,
  useRepos,
  useSettings,
} from '../../app/hooks';
import { ingredientDisplayName, type IngredientRecord, type RecipeRecord } from '../../data';
import { costTrend } from '../../domain';
import {
  remindersSupported,
  requestReminderPermission,
  scheduleReminder,
  type ReminderEvery,
} from '../../services/reminders';
import { Button } from '../../ui/Button';
import { formatPercent } from '../../ui/format';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { showToast } from '../../ui/toast';

const DAY_MS = 86_400_000;

/** The 3 ingredients used in the most products (those are worth re-checking). */
function topIngredientNames(
  recipes: readonly RecipeRecord[],
  ingredients: readonly IngredientRecord[],
  lang: Parameters<typeof ingredientDisplayName>[1],
): string[] {
  const uses = new Map<string, number>();
  for (const r of recipes) {
    const ids = new Set(r.lines.flatMap((l) => (l.kind === 'ingredient' ? [l.refId] : [])));
    for (const id of ids) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  return (
    ingredients
      .filter((i) => uses.has(i.id) && i.purchasePrice !== undefined && i.kind !== 'packaging')
      .map((i) => ({ name: ingredientDisplayName(i, lang), uses: uses.get(i.id) ?? 0 }))
      // Most used first; ties alphabetically, so the reminder text doesn't change at random.
      .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, lang))
      .slice(0, 3)
      .map((i) => i.name)
  );
}

function lastPriceUpdate(ingredients: readonly IngredientRecord[]): Date | undefined {
  const last = ingredients
    .flatMap((i) => i.priceHistory.map((p) => p.date))
    .sort()
    .at(-1);
  return last ? new Date(last) : undefined;
}

/** Keeps the one planned reminder up to date (text, date) on the phone. Renders nothing. */
export function ReminderScheduler() {
  const { t } = useTranslation();
  const db = useDb();
  const lang = useLanguage();
  const settings = useSettings();
  const data = useLiveQuery(
    async () => ({
      recipes: await db.recipes.toArray(),
      ingredients: await db.ingredients.toArray(),
    }),
    [db],
  );
  const every: ReminderEvery = settings?.reminderEvery ?? 'off';
  const plan = useMemo(() => {
    if (!data) return undefined;
    const names = topIngredientNames(data.recipes, data.ingredients, lang);
    return {
      title: t('reminder.title'),
      body: names.length
        ? t('reminder.body', { names: names.join(', ') })
        : t('reminder.bodyGeneric'),
      last: lastPriceUpdate(data.ingredients),
    };
  }, [data, lang, t]);

  const key = plan ? `${every}|${plan.body}|${plan.last?.toISOString() ?? ''}` : '';
  useEffect(() => {
    if (!plan || !remindersSupported()) return;
    void scheduleReminder(every, { title: plan.title, body: plan.body }, plan.last).catch(
      () => undefined,
    );
    // `key` captures everything the reminder depends on.
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

async function turnOn(
  every: Exclude<ReminderEvery, 'off'>,
  save: (e: ReminderEvery) => void,
  t: (k: string) => string,
) {
  // Never leave the switch silently unchanged: an error reads like a refusal.
  const granted = await requestReminderPermission().catch(() => false);
  if (granted) {
    save(every);
    showToast({ message: t(every === '4w' ? 'reminder.enabledMonth' : 'reminder.enabled') });
    return true;
  }
  save('off');
  showToast({ message: t('reminder.denied'), durationMs: 8000 });
  return false;
}

/** One-time card on Home: "Prices in shops change — remind me every 2 weeks?" (phone only). */
export function ReminderPrompt({ productCount }: { productCount: number }) {
  const { t } = useTranslation();
  const repos = useRepos();
  const settings = useSettings();
  if (!settings || !remindersSupported() || settings.reminderAsked || productCount === 0) {
    return null;
  }
  // Don't stack two tips: wait until the first Home tip is gone or there are 2+ products.
  if (!settings.homeHintDismissed && productCount < 2) return null;
  const save = (reminderEvery: ReminderEvery) =>
    void repos.settings.update({ reminderEvery, reminderAsked: true });
  return (
    <div role="note" className="flex gap-3 rounded-card bg-lavender p-4 shadow-card">
      <BellRing aria-hidden="true" className="mt-0.5 shrink-0" size={22} />
      <div className="flex flex-1 flex-col gap-2">
        <p className="font-extrabold">{t('reminder.promptTitle')}</p>
        <p>{t('reminder.promptBody')}</p>
        <div className="flex flex-wrap items-center gap-x-4">
          <Button variant="secondary" onClick={() => void turnOn('2w', save, t)}>
            {t('reminder.enable')}
          </Button>
          <button
            type="button"
            className="min-h-12 font-semibold text-muted"
            onClick={() => save('off')}
          >
            {t('reminder.notNow')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Settings → Reminders: Off / every 2 weeks / monthly (phone only). */
export function ReminderSetting() {
  const { t } = useTranslation();
  const repos = useRepos();
  const settings = useSettings();
  if (!settings || !remindersSupported()) return null;
  const save = (reminderEvery: ReminderEvery) =>
    void repos.settings.update({ reminderEvery, reminderAsked: true });
  return (
    <div className="flex flex-col gap-2">
      <SegmentedControl<ReminderEvery>
        label={t('settings.reminder.label')}
        value={settings.reminderEvery ?? 'off'}
        options={[
          { value: 'off', label: t('settings.reminder.off') },
          { value: '2w', label: t('settings.reminder.twoWeeks') },
          { value: '4w', label: t('settings.reminder.month') },
        ]}
        onChange={(v) => (v === 'off' ? save('off') : void turnOn(v, save, t))}
      />
      <p className="text-sm text-muted">{t('settings.reminder.hint')}</p>
    </div>
  );
}

/** "In 30 days your costs rose by 7% on average. Most: Honey cake +12%." (only when ≥ 1%). */
export function CostTrendCard({ recipes }: { recipes: readonly RecipeRecord[] }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const ctx = useCalcContext();
  // "30 days ago" is fixed when the card mounts (no clock reads during render).
  const [since] = useState(() => new Date(Date.now() - 30 * DAY_MS).toISOString());
  const trend = useMemo(() => (ctx ? costTrend(ctx, since) : undefined), [ctx, since]);
  if (!trend?.products.length || trend.average.abs().lt(0.01)) return null;
  const up = trend.average.gt(0);
  const Icon = up ? TrendingUp : TrendingDown;
  const top = trend.top;
  const topName = top ? recipes.find((r) => r.id === top.recipeId)?.name : undefined;
  const signed = (d: typeof trend.average) => `${d.gt(0) ? '+' : ''}${formatPercent(d, locale)}`;
  return (
    <div
      role="note"
      className="flex gap-3 rounded-card bg-surface p-4 shadow-card"
      data-testid="cost-trend"
    >
      <Icon
        aria-hidden="true"
        className={['mt-0.5 shrink-0', up ? 'text-danger' : 'text-good'].join(' ')}
        size={22}
      />
      <div className="flex flex-1 flex-col gap-1">
        <p className="font-bold">
          {t(up ? 'home.trend.up' : 'home.trend.down', {
            pct: formatPercent(trend.average.abs(), locale),
          })}
        </p>
        {top && topName && trend.products.length > 1 ? (
          <p className="text-muted">
            {t('home.trend.top', { name: topName, pct: signed(top.change) })}
          </p>
        ) : null}
        <Link href="/ingredients/update" className="min-h-12 py-3 font-bold text-accent">
          {t('pantry.updatePrices')}
        </Link>
      </div>
    </div>
  );
}
