import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useCalcContext, useDb, useLocale, useRepos, useSettings } from '../../app/hooks';
import type { RecipeRecord } from '../../data';
import { compareChannels, dec } from '../../domain';
import { formatMoney, formatPercent } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';
import { StatusChip } from '../../ui/StatusChip';

/** Channel comparison (Pro, TZ §7 feature 9): price, profit and margin per channel, side by side. */
export function ChannelCompareSheet({
  recipe,
  open,
  onClose,
}: {
  recipe: RecipeRecord;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const ctx = useCalcContext();
  const locale = useLocale();
  const settings = useSettings();
  const channels = useLiveQuery(() => repos.channels.list(), [db]) ?? [];
  const rows = useMemo(
    () => (ctx && open ? compareChannels(recipe.id, ctx) : []),
    [ctx, open, recipe.id],
  );
  if (!open || !settings) return null;
  const money = (v: Parameters<typeof formatMoney>[0]) => formatMoney(v, settings.currency, locale);
  const name = (id: string | undefined) => {
    if (!id) return t('editor.channel.none');
    const c = channels.find((x) => x.id === id);
    if (!c) return '?';
    return c.presetKey ? t(`channels.preset.${c.presetKey}`) : c.name;
  };

  return (
    <Sheet
      open
      title={t('editor.channel.compareTitle')}
      onClose={onClose}
      closeLabel={t('common.done')}
    >
      <p className="text-sm text-muted">
        {recipe.currentPrice
          ? t('editor.channel.compareAtCurrent', { price: money(dec(recipe.currentPrice)) })
          : t('editor.channel.compareAtRecommended')}
      </p>
      <ul className="flex flex-col gap-2" data-testid="channel-compare">
        {rows.map((r) => (
          <li
            key={r.channelId ?? 'none'}
            className="flex flex-col gap-1 rounded-card border border-border p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{name(r.channelId)}</span>
              {r.evaluation ? <StatusChip status={r.evaluation.status} /> : null}
            </div>
            <dl className="grid grid-cols-3 gap-2 text-sm tabular-nums">
              <div>
                <dt className="text-muted">{t('editor.channel.colPrice')}</dt>
                <dd className="font-semibold">
                  {r.recommendedPrice ? money(r.recommendedPrice) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-muted">{t('editor.channel.colProfit')}</dt>
                <dd>{r.evaluation ? money(r.evaluation.profit) : '—'}</dd>
              </div>
              <div>
                <dt className="text-muted">{t('editor.channel.colMargin')}</dt>
                <dd>{r.evaluation?.margin ? formatPercent(r.evaluation.margin, locale) : '—'}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
