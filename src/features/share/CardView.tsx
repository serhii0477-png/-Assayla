import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ForwardedRef,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { Illustration } from '../../ui/illustrations';
import {
  CARD_H,
  CARD_W,
  DEFAULT_PHOTO_FRAME,
  MAX_SQUEEZE,
  cardSqueeze,
  nameFontSize,
  type CardContent,
  type CardTemplate,
  type PhotoFrame,
} from './card-layout';

/** Lets the card screen move the photo with a finger (or arrow keys) right on the preview. */
export interface PhotoEditHandlers {
  label: string;
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLDivElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * The product photo in its frame: sized by `fit`, then moved/zoomed by the frame, over a soft
 * blurred copy of itself (so a photo moved aside or zoomed out never leaves an empty hole).
 */
function PhotoBox({
  url,
  frame = DEFAULT_PHOTO_FRAME,
  style,
  edit,
}: {
  url: string;
  frame?: PhotoFrame | undefined;
  style: CSSProperties;
  edit?: PhotoEditHandlers | undefined;
}) {
  const fill: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    display: 'block',
  };
  const movable = !!edit;
  return (
    <div
      data-testid="card-photo"
      style={{
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
        touchAction: movable ? 'none' : undefined,
        cursor: movable ? 'grab' : undefined,
        background: frame.bg,
        ...style,
      }}
      {...(edit
        ? {
            role: 'group',
            tabIndex: 0,
            'aria-label': edit.label,
            onPointerDown: edit.onPointerDown,
            onPointerMove: edit.onPointerMove,
            onPointerUp: edit.onPointerUp,
            onPointerCancel: edit.onPointerUp,
            onKeyDown: edit.onKeyDown,
          }
        : {})}
    >
      {/* Fills whatever the moved/zoomed photo doesn't cover (unless the edge colour does). */}
      {frame.bg ? null : (
        <img
          src={url}
          alt=""
          draggable={false}
          style={{
            ...fill,
            objectFit: 'cover',
            filter: 'blur(14px)',
            transform: 'scale(1.15)',
            opacity: 0.8,
          }}
        />
      )}
      <img
        src={url}
        alt=""
        draggable={false}
        data-testid="card-photo-img"
        style={{
          ...fill,
          objectFit: frame.fit,
          transform: `translate(${frame.x - 50}%, ${frame.y - 50}%) scale(${frame.zoom})`,
          transformOrigin: '50% 50%',
        }}
      />
    </div>
  );
}

/**
 * Fixed palettes (not theme tokens): the exported image must look the same in light and dark
 * mode. Long names wrap and shrink — never cut (TZ M6). Pastel palette = variant 3.
 */
const ROUNDED = '"Nunito Variable", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const THEMES: Record<
  CardTemplate,
  {
    bg: string;
    fg: string;
    muted: string;
    accent: string;
    priceBg: string;
    priceFg: string;
    font: string;
  }
> = {
  classic: {
    bg: '#FCEFE7',
    fg: '#3F1F37',
    muted: '#765A6C',
    accent: '#4A2342',
    priceBg: '#FFD8C4',
    priceFg: '#3F1F37',
    font: ROUNDED,
  },
  minimal: {
    bg: '#F6F1EA',
    fg: '#2B2520',
    muted: '#6B625A',
    accent: '#2B2520',
    priceBg: 'transparent',
    priceFg: '#2B2520',
    font: 'Georgia, "Times New Roman", "Noto Serif", serif',
  },
  bold: {
    bg: '#4A2342',
    fg: '#FFFFFF',
    muted: '#F4E2EC',
    accent: '#FFD8C4',
    priceBg: '#FFD8C4',
    priceFg: '#3F1F37',
    font: ROUNDED,
  },
};

const clampText = (text: string | undefined, max: number) =>
  text && text.length > max ? `${text.slice(0, max - 1)}…` : text;

/** At most `lines` lines, ending with "…" (never a half-cut line). */
const lineClamp = (lines: number): CSSProperties => ({
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: lines,
  overflow: 'hidden',
});

/**
 * Packs a fixed-size card: after each render it checks whether the content spills over the bottom
 * and, if so, re-renders one squeeze level tighter (see `cardSqueeze`). Starts roomy again whenever
 * the texts or style change, and re-checks once web fonts have loaded.
 */
function useFitLevel(fitKey: string, forwarded: ForwardedRef<HTMLDivElement>) {
  const node = useRef<HTMLDivElement>(null);
  useImperativeHandle(forwarded, () => node.current as HTMLDivElement);
  const [fit, setFit] = useState({ key: fitKey, level: 0, fonts: 0 });
  const level = fit.key === fitKey ? fit.level : 0;
  useLayoutEffect(() => {
    const el = node.current;
    if (!el || el.clientHeight === 0) return; // not laid out (tests without layout)
    if (el.scrollHeight > el.clientHeight + 1 && level < MAX_SQUEEZE) {
      // One step tighter; settles within a few renders (one per squeeze level).
      setFit((f) => ({ ...f, key: fitKey, level: level + 1 }));
    }
  }, [fitKey, level, fit.fonts]);
  useLayoutEffect(() => {
    let alive = true;
    // Text is measured again with the real font (it can be wider than the fallback).
    void document.fonts?.ready.then(() => {
      if (alive) setFit((f) => ({ key: '', level: 0, fonts: f.fonts + 1 }));
    });
    return () => {
      alive = false;
    };
  }, []);
  return { level, node };
}

export const CardView = forwardRef<
  HTMLDivElement,
  { content: CardContent; photoEdit?: PhotoEditHandlers | undefined }
>(function CardView({ content, photoEdit }, ref) {
  const th = THEMES[content.template];
  const fitKey = [
    content.template,
    content.name,
    content.description,
    content.ingredients,
    content.weight,
    content.price,
    content.brand.name,
    content.brand.contact,
    content.brand.logoUrl ? 'logo' : '',
    content.photoUrl ? 'photo' : '',
    content.watermark ? 'mark' : '',
  ].join('');
  const { level, node } = useFitLevel(fitKey, ref);
  const squeeze = cardSqueeze(level);
  // The watermark sits in the bottom-right corner: keep the brand line clear of it.
  const bottomPad = content.watermark ? 30 : 22;
  const root: CSSProperties = {
    width: CARD_W,
    height: CARD_H,
    background: th.bg,
    color: th.fg,
    fontFamily: th.font,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    position: 'relative',
    boxSizing: 'border-box',
  };
  const nameStyle: CSSProperties = {
    fontSize: nameFontSize(content.name),
    lineHeight: 1.12,
    fontWeight: content.template === 'minimal' ? 600 : 800,
    overflowWrap: 'anywhere',
    hyphens: 'auto',
    margin: 0,
  };
  const small: CSSProperties = { fontSize: 13, lineHeight: 1.35, color: th.muted, margin: 0 };
  const hasPhoto = !!content.photoUrl;
  const centered = content.template === 'minimal';
  const nameBlock = <h1 style={{ ...nameStyle, flexShrink: 0 }}>{content.name}</h1>;

  // Description and ingredients give way (whole lines) when the card is full — see useFitLevel;
  // the name, weight, price and brand are never cut.
  const details = (
    <div
      data-testid="card-details"
      data-squeeze={level}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: content.template === 'bold' ? 6 : 8,
        flexShrink: 0,
      }}
    >
      {content.description && squeeze.descriptionLines > 0 ? (
        <p style={{ ...small, ...lineClamp(squeeze.descriptionLines), color: th.fg }}>
          {clampText(content.description, 160)}
        </p>
      ) : null}
      {content.ingredients && squeeze.ingredientLines > 0 ? (
        <p style={{ ...small, ...lineClamp(squeeze.ingredientLines) }}>
          <b style={{ color: th.fg }}>{content.labels.ingredients}:</b>{' '}
          {clampText(content.ingredients, 180)}
        </p>
      ) : null}
      {content.weight ? (
        <p style={{ ...small, ...lineClamp(1) }}>
          <b style={{ color: th.fg }}>{content.labels.weight}:</b> {content.weight}
        </p>
      ) : null}
    </div>
  );

  const price = content.price ? (
    <div
      data-testid="card-price"
      style={{
        // Centred on the card in every style (symmetric), always whole.
        alignSelf: 'center',
        flexShrink: 0,
        maxWidth: '100%',
        boxSizing: 'border-box',
        background: th.priceBg,
        color: th.priceFg,
        borderRadius: content.template === 'minimal' ? 0 : 999,
        padding: content.template === 'minimal' ? '0 0 2px' : '8px 18px',
        fontSize: content.price.length > 14 ? 24 : 30,
        lineHeight: 1.2,
        fontWeight: 800,
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        borderBottom: content.template === 'minimal' ? `2px solid ${th.fg}` : undefined,
      }}
    >
      {content.price}
    </div>
  ) : null;

  const brand =
    content.brand.name || content.brand.contact || content.brand.logoUrl ? (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          justifyContent: 'center',
          flexShrink: 0,
          minWidth: 0,
        }}
      >
        {content.brand.logoUrl ? (
          <img
            src={content.brand.logoUrl}
            alt=""
            style={{ width: 34, height: 34, borderRadius: 999, objectFit: 'cover', flexShrink: 0 }}
          />
        ) : null}
        <div style={{ minWidth: 0, textAlign: 'center' }}>
          {content.brand.name ? (
            <p style={{ margin: 0, fontSize: 14, fontWeight: 700, overflowWrap: 'anywhere' }}>
              {clampText(content.brand.name, 40)}
            </p>
          ) : null}
          {content.brand.contact ? (
            <p style={{ ...small, fontSize: 12, overflowWrap: 'anywhere' }}>
              {clampText(content.brand.contact, 60)}
            </p>
          ) : null}
        </div>
      </div>
    ) : null;

  const watermark = content.watermark ? (
    <span
      data-testid="card-watermark"
      style={{
        position: 'absolute',
        right: 12,
        bottom: 8,
        fontSize: 10,
        color: th.muted,
        opacity: 0.8,
      }}
    >
      {content.labels.watermark}
    </span>
  ) : null;

  if (content.template === 'bold') {
    return (
      <div
        ref={node}
        style={{ ...root, padding: `24px 24px ${bottomPad}px`, gap: 14 }}
        data-testid="card"
      >
        {content.photoUrl ? (
          <PhotoBox
            url={content.photoUrl}
            frame={content.photoFrame}
            edit={photoEdit}
            style={{
              width: Math.round(132 * squeeze.photo),
              height: Math.round(132 * squeeze.photo),
              flexShrink: 0,
              borderRadius: 999,
              border: '4px solid #FFFFFF',
              boxSizing: 'border-box',
              // Centred above the name — never over it.
              alignSelf: 'center',
            }}
          />
        ) : null}
        {nameBlock}
        {details}
        <div style={{ flex: '1 0 0' }} />
        {price}
        {brand}
        {watermark}
      </div>
    );
  }

  return (
    <div ref={node} style={root} data-testid="card">
      {content.photoUrl ? (
        <PhotoBox
          url={content.photoUrl}
          frame={content.photoFrame}
          edit={photoEdit}
          style={{
            width: centered ? CARD_W - 48 : CARD_W,
            height: Math.round((centered ? 180 : 215) * squeeze.photo),
            margin: centered ? '24px 24px 0' : 0,
            borderRadius: centered ? 12 : 0,
          }}
        />
      ) : content.template === 'classic' ? (
        // No photo: a calm band with the product's line drawing (or its first letter).
        <div
          aria-hidden="true"
          style={{
            height: Math.round(150 * squeeze.photo),
            flexShrink: 0,
            background: `linear-gradient(135deg, ${th.priceBg} 0%, #E6D3EC 100%)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: th.accent,
            fontSize: 72,
            fontWeight: 800,
            opacity: 0.9,
          }}
        >
          {content.illustration ? (
            <Illustration name={content.illustration} size={110} />
          ) : (
            content.name.trim().charAt(0).toUpperCase()
          )}
        </div>
      ) : null}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          padding: centered ? `20px 28px ${bottomPad}px` : `18px 22px ${bottomPad}px`,
          // Never shrinks: if it doesn't fit, the card spills over and useFitLevel packs tighter.
          flex: '1 0 auto',
          textAlign: centered ? 'center' : 'left',
          border: centered && !hasPhoto ? `1px solid ${th.muted}` : undefined,
          margin: centered && !hasPhoto ? 16 : 0,
        }}
      >
        {nameBlock}
        {details}
        <div style={{ flex: '1 0 0' }} />
        {price}
        {brand}
      </div>
      {watermark}
    </div>
  );
});
