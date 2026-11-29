import { useLiveQuery } from 'dexie-react-hooks';
import { FileText, Share2 } from 'lucide-react';
import { forwardRef, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Redirect, useLocation } from 'wouter';
import { useCalcContext, useDb, useLocale, useSettings } from '../../app/hooks';
import { useIsPro } from '../../app/pro';
import { analyzeRecipe, roundMoney } from '../../domain';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { showToast } from '../../ui/toast';
import { CARD_H, CARD_W } from './card-layout';
import { cardFileName, renderCard, shareOrDownload, type CardFormat } from './exportCard';
import { customerPriceText } from './price-text';

const MAX_ITEMS = 12;

interface Row {
  id: string;
  name: string;
  price: string;
}

const PriceListView = forwardRef<
  HTMLDivElement,
  { title: string; rows: Row[]; brand: { name?: string; contact?: string; logo?: string } }
>(function PriceListView({ title, rows, brand }, ref) {
  const size = rows.length > 8 ? 14 : 16;
  return (
    <div
      ref={ref}
      data-testid="price-list"
      style={{
        width: CARD_W,
        height: CARD_H,
        background: '#FFFDF9',
        color: '#2B2520',
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif',
        padding: 24,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {brand.logo ? (
          <img
            src={brand.logo}
            alt=""
            style={{ width: 40, height: 40, borderRadius: 999, objectFit: 'cover' }}
          />
        ) : null}
        <h1
          style={{
            margin: 0,
            fontSize: 24,
            fontWeight: 800,
            color: '#5A2C6A',
            overflowWrap: 'anywhere',
          }}
        >
          {title}
        </h1>
      </div>
      <ul
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        {rows.map((r) => (
          <li
            key={r.id}
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'baseline',
              fontSize: size,
              borderBottom: '1px dotted #CDBFB2',
              paddingBottom: 4,
            }}
          >
            <span style={{ flex: 1, overflowWrap: 'anywhere' }}>{r.name}</span>
            <b style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{r.price}</b>
          </li>
        ))}
      </ul>
      <div style={{ flex: 1 }} />
      {brand.contact ? (
        <p style={{ margin: 0, fontSize: 13, color: '#6B625A' }}>{brand.contact}</p>
      ) : null}
    </div>
  );
});

/** Price list of several products (Pro, TZ §8). */
export function PriceListScreen() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const db = useDb();
  const ctx = useCalcContext();
  const locale = useLocale();
  const settings = useSettings();
  const isPro = useIsPro();
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), [db]);
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<CardFormat>();
  const node = useRef<HTMLDivElement>(null);

  const all = useMemo(() => {
    if (!ctx || !recipes || !settings) return [];
    return recipes.flatMap((r) => {
      const a = analyzeRecipe(r.id, ctx);
      if (!a.ok) return [];
      const raw =
        a.current?.customerPrice ??
        (a.recommended.ok ? a.recommended.value.customerPrice : undefined);
      if (!raw?.gt(0)) return [];
      return [
        {
          id: r.id,
          name: r.name,
          price: customerPriceText(
            r,
            roundMoney(raw, settings.currency),
            r.card?.pricePer,
            settings.currency,
            locale,
            t,
          ),
        },
      ];
    });
  }, [ctx, recipes, settings, locale, t]);

  if (settings && !isPro) return <Redirect to="/" replace />;
  if (!settings) return <Screen>{null}</Screen>;
  const rows = all.filter((r) => !excluded[r.id]).slice(0, MAX_ITEMS);
  const title = settings.brand.name
    ? t('priceList.titleBrand', { name: settings.brand.name })
    : t('priceList.title');

  async function exportAs(format: CardFormat) {
    if (!node.current || busy) return;
    setBusy(format);
    try {
      const blob = await renderCard(node.current, format);
      const result = await shareOrDownload(blob, cardFileName(title, format), title);
      if (result !== 'cancelled') analytics.track({ name: 'share_card_exported', format });
      if (result === 'downloaded') showToast({ message: t('card.saved') });
    } catch {
      showToast({ message: t('card.error') });
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <Screen
      title={t('priceList.title')}
      onBack={() => navigate('/')}
      backLabel={t('nav.products')}
      footer={
        <div className="flex gap-2">
          <Button
            className="flex-1"
            onClick={() => void exportAs('png')}
            disabled={!!busy || rows.length === 0}
          >
            <Share2 aria-hidden="true" size={20} />
            {t('card.sharePng')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => void exportAs('pdf')}
            disabled={!!busy || rows.length === 0}
          >
            <FileText aria-hidden="true" size={20} />
            {t('card.pdf')}
          </Button>
        </div>
      }
    >
      <div
        className="mx-auto overflow-hidden rounded-card shadow-md"
        style={{ width: CARD_W, maxWidth: '100%' }}
      >
        <PriceListView
          ref={node}
          title={title}
          rows={rows}
          brand={{
            ...(settings.brand.contact ? { contact: settings.brand.contact } : {}),
            ...(settings.brand.logo ? { logo: settings.brand.logo } : {}),
          }}
        />
      </div>
      <p className="text-sm text-muted">{t('priceList.hint', { max: MAX_ITEMS })}</p>
      <ul className="flex flex-col rounded-card border border-border bg-surface">
        {all.map((r) => (
          <li key={r.id}>
            <label className="flex min-h-12 items-center gap-3 px-4">
              <input
                type="checkbox"
                checked={!excluded[r.id]}
                onChange={(e) => setExcluded({ ...excluded, [r.id]: !e.target.checked })}
                className="h-5 w-5 accent-[var(--accent)]"
              />
              <span className="flex-1 break-words">{r.name}</span>
              <span className="text-sm tabular-nums">{r.price}</span>
            </label>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
