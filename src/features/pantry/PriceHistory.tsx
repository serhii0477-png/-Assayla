import { useTranslation } from 'react-i18next';
import { useLocale, useSettings } from '../../app/hooks';
import type { IngredientRecord } from '../../data';
import { dec, pricePerBasis, type Dec } from '../../domain';
import { formatMoney } from '../../ui/format';

interface Point {
  date: string;
  value: Dec;
}

/**
 * Price history of an ingredient, normalised per kg / l / piece so packs of different sizes
 * compare. A small hand-drawn SVG line (no chart library, see DECISIONS.md).
 * In M7 the chart becomes a Pro feature (TZ §8); the data is always recorded.
 */
export function PriceHistory({ ingredient }: { ingredient: IngredientRecord }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const settings = useSettings();
  if (!settings || ingredient.priceHistory.length === 0) return null;

  const cupMl = dec(settings.cupMl);
  const points: Point[] = [];
  let basis = 'kg';
  for (const p of ingredient.priceHistory) {
    const per = pricePerBasis(
      dec(p.purchasePrice),
      dec(p.purchaseQty ?? ingredient.purchaseQty),
      p.purchaseUnit ?? ingredient.purchaseUnit,
      cupMl,
    );
    if (per) {
      points.push({ date: p.date, value: per.value });
      basis = per.basis;
    }
  }
  if (points.length === 0) return null;

  const dateFmt = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const money = (v: Dec) => formatMoney(v, settings.currency, locale);
  const recent = [...points].reverse().slice(0, 6);

  // Chart geometry (display only).
  const W = 300;
  const H = 64;
  const values = points.map((p) => Number(p.value.toFixed(4)));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const xs = points.map((_, i) =>
    points.length === 1 ? W / 2 : (i / (points.length - 1)) * (W - 8) + 4,
  );
  const ys = values.map((v) => H - 6 - ((v - min) / span) * (H - 12));
  const path = xs
    .map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${(ys[i] ?? 0).toFixed(1)}`)
    .join(' ');

  return (
    <section className="flex flex-col gap-2" aria-labelledby={`history-${ingredient.id}`}>
      <h3 id={`history-${ingredient.id}`} className="font-semibold">
        {t('pantry.history.title', { basis: t(`pantry.basis.${basis}`) })}
      </h3>
      {points.length > 1 ? (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-16 w-full text-accent"
          role="img"
          aria-label={t('pantry.history.chart', {
            first: money(points[0]?.value ?? dec(0)),
            last: money(points.at(-1)?.value ?? dec(0)),
          })}
        >
          <path
            d={path}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {xs.map((x, i) => (
            <circle key={i} cx={x} cy={ys[i]} r={3} fill="currentColor" />
          ))}
        </svg>
      ) : null}
      <ul className="flex flex-col text-sm tabular-nums">
        {recent.map((p, i) => (
          <li key={`${p.date}-${i}`} className="flex justify-between gap-2 py-1">
            <span className="text-muted">{dateFmt.format(new Date(p.date))}</span>
            <span>{money(p.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
