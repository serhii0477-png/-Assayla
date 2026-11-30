import { forwardRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { Illustration } from '../../ui/illustrations';
import {
  CARD_H,
  CARD_W,
  DEFAULT_PHOTO_FRAME,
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
 * The product photo in its frame. `cover`: fills the frame from the chosen point with zoom;
 * `contain`: the whole photo, centred, over a soft blurred copy (nothing is cut off).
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
  const pos = `${frame.x}% ${frame.y}%`;
  const fill: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    display: 'block',
  };
  const movable = !!edit && frame.fit === 'cover';
  return (
    <div
      data-testid="card-photo"
      style={{
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
        touchAction: movable ? 'none' : undefined,
        cursor: movable ? 'grab' : undefined,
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
      {frame.fit === 'contain' ? (
        <>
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
          <img src={url} alt="" draggable={false} style={{ ...fill, objectFit: 'contain' }} />
        </>
      ) : (
        <img
          src={url}
          alt=""
          draggable={false}
          style={{
            ...fill,
            objectFit: 'cover',
            objectPosition: pos,
            transform: `scale(${frame.zoom})`,
            transformOrigin: pos,
          }}
        />
      )}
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

export const CardView = forwardRef<
  HTMLDivElement,
  { content: CardContent; photoEdit?: PhotoEditHandlers | undefined }
>(function CardView({ content, photoEdit }, ref) {
  const th = THEMES[content.template];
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

  const details = (
    <>
      {content.description ? (
        <p style={{ ...small, color: th.fg }}>{clampText(content.description, 160)}</p>
      ) : null}
      {content.ingredients ? (
        <p style={small}>
          <b style={{ color: th.fg }}>{content.labels.ingredients}:</b>{' '}
          {clampText(content.ingredients, 180)}
        </p>
      ) : null}
      {content.weight ? (
        <p style={small}>
          <b style={{ color: th.fg }}>{content.labels.weight}:</b> {content.weight}
        </p>
      ) : null}
    </>
  );

  const price = content.price ? (
    <div
      data-testid="card-price"
      style={{
        alignSelf: centered ? 'center' : 'flex-start',
        background: th.priceBg,
        color: th.priceFg,
        borderRadius: content.template === 'minimal' ? 0 : 999,
        padding: content.template === 'minimal' ? '0 0 2px' : '8px 18px',
        fontSize: 30,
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
          justifyContent: centered ? 'center' : 'flex-start',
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
        <div style={{ minWidth: 0, textAlign: centered ? 'center' : 'left' }}>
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
      <div ref={ref} style={{ ...root, padding: 24, gap: 14 }} data-testid="card">
        {content.photoUrl ? (
          <PhotoBox
            url={content.photoUrl}
            frame={content.photoFrame}
            edit={photoEdit}
            style={{
              width: 150,
              height: 150,
              borderRadius: 999,
              border: '4px solid #FFFFFF',
              alignSelf: 'flex-end',
              marginBottom: -40,
            }}
          />
        ) : null}
        <h1 style={nameStyle}>{content.name}</h1>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{details}</div>
        <div style={{ flex: 1 }} />
        {price}
        {brand}
        {watermark}
      </div>
    );
  }

  return (
    <div ref={ref} style={root} data-testid="card">
      {content.photoUrl ? (
        <PhotoBox
          url={content.photoUrl}
          frame={content.photoFrame}
          edit={photoEdit}
          style={{
            width: centered ? CARD_W - 48 : CARD_W,
            height: centered ? 180 : 215,
            margin: centered ? '24px 24px 0' : 0,
            borderRadius: centered ? 12 : 0,
          }}
        />
      ) : content.template === 'classic' ? (
        // No photo: a calm band with the product's line drawing (or its first letter).
        <div
          aria-hidden="true"
          style={{
            height: 150,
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
          padding: centered ? '20px 28px 22px' : '18px 22px 22px',
          flex: 1,
          minHeight: 0,
          textAlign: centered ? 'center' : 'left',
          border: centered && !hasPhoto ? `1px solid ${th.muted}` : undefined,
          margin: centered && !hasPhoto ? 16 : 0,
        }}
      >
        <h1 style={nameStyle}>{content.name}</h1>
        {details}
        <div style={{ flex: 1 }} />
        {price}
        {brand}
      </div>
      {watermark}
    </div>
  );
});
