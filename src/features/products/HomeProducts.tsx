import { LayoutGrid, List, RefreshCw, Table2, ZoomIn, ZoomOut } from 'lucide-react';
import { useRef, type PointerEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'wouter';
import type { RecipeRecord } from '../../data';
import type { AnalyzeResult, Dec, MarginStatus } from '../../domain';
import { formatMoney, formatPercent, formatWholePercent } from '../../ui/format';
import { Illustration } from '../../ui/illustrations';
import { productLook, TONE_BG, type Look } from '../../ui/look';
import { StatusChip } from '../../ui/StatusChip';

import { nextTileSize, type HomeView, type TileSize } from './home-view';

export interface ProductRow {
  recipe: RecipeRecord;
  analysis: AnalyzeResult;
}

const HEART_STROKE: Record<MarginStatus, string> = {
  good: 'text-good',
  caution: 'text-caution',
  loss: 'text-danger',
};

/** Margin inside a little heart (variant 3). Colour follows the status; the word is on the chip. */
export function MarginHeart({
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

/** Numbers every view shows: the price (current, else recommended), margin, cost. */
function figures(row: ProductRow) {
  const { analysis } = row;
  if (!analysis.ok) return undefined;
  const evaluation =
    analysis.current ??
    (analysis.recommended.ok ? analysis.recommended.value.evaluation : undefined);
  return {
    evaluation,
    price: evaluation && evaluation.customerPrice.gt(0) ? evaluation.customerPrice : undefined,
    cost: analysis.cost.unitCost,
  };
}

/** View switch (tiles / list / table) and, for tiles, smaller / bigger. */
export function HomeViewBar({
  view,
  size,
  onView,
  onSize,
}: {
  view: HomeView;
  size: TileSize;
  onView: (v: HomeView) => void;
  onSize: (s: TileSize) => void;
}) {
  const { t } = useTranslation();
  const views: { value: HomeView; icon: ReactNode }[] = [
    { value: 'tiles', icon: <LayoutGrid aria-hidden="true" size={20} /> },
    { value: 'list', icon: <List aria-hidden="true" size={20} /> },
    { value: 'table', icon: <Table2 aria-hidden="true" size={20} /> },
  ];
  const btn =
    'flex h-12 w-12 items-center justify-center rounded-full disabled:opacity-40 has-[:focus-visible]:outline-3';
  return (
    <div className="flex flex-wrap items-center justify-between gap-2" data-testid="home-view-bar">
      <div
        role="group"
        aria-label={t('home.view.label')}
        className="flex rounded-full bg-surface-2 p-0.5"
      >
        {views.map((v) => (
          <button
            key={v.value}
            type="button"
            aria-pressed={view === v.value}
            aria-label={t(`home.view.${v.value}`)}
            title={t(`home.view.${v.value}`)}
            onClick={() => onView(v.value)}
            className={[
              btn,
              view === v.value ? 'bg-surface text-text shadow-card' : 'text-muted',
            ].join(' ')}
          >
            {v.icon}
          </button>
        ))}
      </div>
      {view === 'tiles' ? (
        <div className="flex gap-1">
          <button
            type="button"
            aria-label={t('home.view.smaller')}
            title={t('home.view.smaller')}
            disabled={size === 's'}
            onClick={() => onSize(nextTileSize(size, -1))}
            className={[btn, 'text-text hover:bg-surface-2'].join(' ')}
          >
            <ZoomOut aria-hidden="true" size={20} />
          </button>
          <button
            type="button"
            aria-label={t('home.view.bigger')}
            title={t('home.view.bigger')}
            disabled={size === 'l'}
            onClick={() => onSize(nextTileSize(size, 1))}
            className={[btn, 'text-text hover:bg-surface-2'].join(' ')}
          >
            <ZoomIn aria-hidden="true" size={20} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function PicturePuck({ look, size }: { look: Look; size: number }) {
  return (
    <span
      aria-hidden="true"
      className={['flex shrink-0 items-center justify-center rounded-2xl', TONE_BG[look.tone]].join(
        ' ',
      )}
      style={{ width: size, height: size }}
    >
      <Illustration name={look.illustration} size={Math.round(size * 0.68)} className="text-text" />
    </span>
  );
}

/** Products as picture tiles (3 sizes); two fingers pinch/spread to change the size. */
function TilesView({
  rows,
  size,
  currency,
  locale,
  onSize,
}: {
  rows: readonly ProductRow[];
  size: TileSize;
  currency: string;
  locale: string;
  onSize: (s: TileSize) => void;
}) {
  const { t } = useTranslation();
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const startDist = useRef(0);
  const dist = () => {
    const [a, b] = [...fingers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const pinch = {
    onPointerDown: (e: PointerEvent<HTMLUListElement>) => {
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.current.size === 2) startDist.current = dist();
    },
    onPointerMove: (e: PointerEvent<HTMLUListElement>) => {
      if (!fingers.current.has(e.pointerId)) return;
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.current.size !== 2 || startDist.current <= 0) return;
      const ratio = dist() / startDist.current;
      // One step per clear gesture; restart from here for the next step.
      if (ratio > 1.3 || ratio < 0.77) {
        onSize(nextTileSize(size, ratio > 1 ? 1 : -1));
        startDist.current = dist();
      }
    },
    onPointerUp: (e: PointerEvent<HTMLUListElement>) => {
      fingers.current.delete(e.pointerId);
      startDist.current = 0;
    },
  };
  const cols =
    size === 's' ? 'grid-cols-3 gap-2' : size === 'm' ? 'grid-cols-2 gap-3' : 'grid-cols-1 gap-3';
  return (
    <ul
      className={['grid', cols].join(' ')}
      data-testid="home-products"
      data-view="tiles"
      data-size={size}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={pinch.onPointerDown}
      onPointerMove={pinch.onPointerMove}
      onPointerUp={pinch.onPointerUp}
      onPointerCancel={pinch.onPointerUp}
    >
      {rows.map((row) => {
        const { recipe, analysis } = row;
        const look = productLook(recipe);
        const f = figures(row);
        const priceText = f?.price ? formatMoney(f.price, currency, locale) : undefined;
        const heart = f?.evaluation?.margin ? (
          <MarginHeart
            margin={f.evaluation.margin}
            status={f.evaluation.status}
            locale={locale}
            label={t('home.card.margin', { value: formatPercent(f.evaluation.margin, locale) })}
          />
        ) : null;
        const alert = recipe.priceAlert ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-surface/80 px-2.5 py-0.5 text-xs font-bold text-accent">
            <RefreshCw aria-hidden="true" size={12} />
            {t('home.card.pricesChanged')}
          </span>
        ) : null;
        if (size === 'l') {
          return (
            <li key={recipe.id} className="min-w-0">
              <Link
                href={`/p/${recipe.id}`}
                className={[
                  'flex items-center gap-4 rounded-card p-4 shadow-card',
                  'transition-transform hover:-translate-y-0.5 active:translate-y-0',
                  TONE_BG[look.tone],
                ].join(' ')}
              >
                <Illustration name={look.illustration} size={88} className="shrink-0 text-text" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-xl leading-snug font-extrabold break-words">
                    {recipe.name}
                  </span>
                  {alert}
                  {analysis.ok ? (
                    <>
                      <span className="flex flex-wrap items-center gap-x-2">
                        {priceText ? (
                          <span className="text-2xl font-extrabold tabular-nums">{priceText}</span>
                        ) : null}
                        {heart}
                      </span>
                      <span className="text-sm text-muted tabular-nums">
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
                </span>
              </Link>
            </li>
          );
        }
        if (size === 's') {
          return (
            <li key={recipe.id} className="min-w-0">
              <Link
                href={`/p/${recipe.id}`}
                className={[
                  'flex h-full flex-col items-center gap-1 rounded-2xl p-2 pt-3 text-center shadow-card',
                  TONE_BG[look.tone],
                ].join(' ')}
              >
                <Illustration name={look.illustration} size={40} className="text-text" />
                <span className="line-clamp-2 text-sm leading-tight font-extrabold break-words">
                  {recipe.name}
                </span>
                {priceText ? (
                  <span className="mt-auto text-sm font-extrabold tabular-nums">{priceText}</span>
                ) : null}
                {recipe.priceAlert ? (
                  <RefreshCw
                    aria-label={t('home.card.pricesChanged')}
                    size={14}
                    className="text-accent"
                  />
                ) : null}
              </Link>
            </li>
          );
        }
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
              {alert}
              {analysis.ok ? (
                <>
                  <div className="mt-auto flex w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
                    {priceText ? (
                      <span className="text-lg font-extrabold tabular-nums">{priceText}</span>
                    ) : null}
                    {heart}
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
  );
}

/** Products as a list: small picture, name, cost; price and margin on the right. */
function ListView({
  rows,
  currency,
  locale,
}: {
  rows: readonly ProductRow[];
  currency: string;
  locale: string;
}) {
  const { t } = useTranslation();
  return (
    <ul
      className="flex flex-col overflow-hidden rounded-card bg-surface shadow-card"
      data-testid="home-products"
      data-view="list"
    >
      {rows.map((row, i) => {
        const { recipe, analysis } = row;
        const f = figures(row);
        return (
          <li key={recipe.id} className={i ? 'border-t border-border' : ''}>
            <Link
              href={`/p/${recipe.id}`}
              className="flex min-h-16 items-center gap-3 px-3 py-2 hover:bg-surface-2"
            >
              <PicturePuck look={productLook(recipe)} size={44} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="line-clamp-2 leading-snug font-extrabold break-words">
                  {recipe.name}
                </span>
                <span className="text-xs text-muted tabular-nums">
                  {analysis.ok
                    ? t('home.card.cost', {
                        value: formatMoney(analysis.cost.unitCost, currency, locale),
                      })
                    : t(`errors.calc.${analysis.error.code}`)}
                </span>
                {recipe.priceAlert ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-accent">
                    <RefreshCw aria-hidden="true" size={12} />
                    {t('home.card.pricesChanged')}
                  </span>
                ) : null}
              </span>
              {f?.price ? (
                <span className="text-base font-extrabold whitespace-nowrap tabular-nums">
                  {formatMoney(f.price, currency, locale)}
                </span>
              ) : null}
              {f?.evaluation?.margin ? (
                <MarginHeart
                  margin={f.evaluation.margin}
                  status={f.evaluation.status}
                  locale={locale}
                  label={t('home.card.margin', {
                    value: formatPercent(f.evaluation.margin, locale),
                  })}
                />
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const STATUS_TEXT: Record<MarginStatus, string> = {
  good: 'text-good',
  caution: 'text-caution',
  loss: 'text-danger',
};

/** Products as a table: name, cost, price, margin — to compare at a glance. */
function TableView({
  rows,
  currency,
  locale,
}: {
  rows: readonly ProductRow[];
  currency: string;
  locale: string;
}) {
  const { t } = useTranslation();
  const th = 'px-2 py-2 text-xs font-bold text-muted';
  return (
    <div className="overflow-x-auto rounded-card bg-surface shadow-card">
      <table
        className="w-full border-collapse text-sm"
        data-testid="home-products"
        data-view="table"
      >
        <thead>
          <tr className="text-left">
            <th scope="col" className={th}>
              {t('home.view.product')}
            </th>
            <th scope="col" className={[th, 'text-right'].join(' ')}>
              {t('home.view.cost')}
            </th>
            <th scope="col" className={[th, 'text-right'].join(' ')}>
              {t('home.view.price')}
            </th>
            <th scope="col" className={[th, 'text-right'].join(' ')}>
              {t('home.view.margin')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const { recipe, analysis } = row;
            const f = figures(row);
            return (
              <tr key={recipe.id} className="border-t border-border">
                <th scope="row" className="px-2 py-1 text-left font-normal">
                  <Link
                    href={`/p/${recipe.id}`}
                    className="flex min-h-12 items-center gap-2 font-extrabold break-words"
                  >
                    <PicturePuck look={productLook(recipe)} size={32} />
                    <span className="min-w-0">{recipe.name}</span>
                  </Link>
                </th>
                <td className="px-2 text-right whitespace-nowrap tabular-nums">
                  {analysis.ok ? formatMoney(analysis.cost.unitCost, currency, locale) : '—'}
                </td>
                <td className="px-2 text-right font-bold whitespace-nowrap tabular-nums">
                  {f?.price ? formatMoney(f.price, currency, locale) : '—'}
                </td>
                <td
                  className={[
                    'px-2 text-right font-bold whitespace-nowrap tabular-nums',
                    f?.evaluation?.margin ? STATUS_TEXT[f.evaluation.status] : 'text-muted',
                  ].join(' ')}
                >
                  {f?.evaluation?.margin ? formatWholePercent(f.evaluation.margin, locale) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function HomeProducts({
  rows,
  view,
  size,
  currency,
  locale,
  onSize,
}: {
  rows: readonly ProductRow[];
  view: HomeView;
  size: TileSize;
  currency: string;
  locale: string;
  onSize: (s: TileSize) => void;
}) {
  if (view === 'list') return <ListView rows={rows} currency={currency} locale={locale} />;
  if (view === 'table') return <TableView rows={rows} currency={currency} locale={locale} />;
  return <TilesView rows={rows} size={size} currency={currency} locale={locale} onSize={onSize} />;
}
