import type { IllustrationName } from '../../ui/look';
/** Card size in CSS px; exported at ×3 → 1080 × 1350 (4:5, fits Instagram and messengers). */
export const CARD_W = 360;
export const CARD_H = 450;

export type CardTemplate = 'classic' | 'minimal' | 'bold';

export interface CardContent {
  template: CardTemplate;
  name: string;
  description?: string | undefined;
  photoUrl?: string | undefined;
  /** Placement of the photo (default: centred, filling the frame). */
  photoFrame?: PhotoFrame | undefined;
  /** Product picture for the band when there is no photo (variant 3 line art). */
  illustration?: IllustrationName | undefined;
  /** Already formatted, e.g. "45,54 грн". */
  price?: string | undefined;
  ingredients?: string | undefined;
  weight?: string | undefined;
  brand: { name?: string | undefined; contact?: string | undefined; logoUrl?: string | undefined };
  /** Free plan: small "made with Assayla" mark (TZ §8). */
  watermark: boolean;
  labels: { ingredients: string; weight: string; watermark: string };
}

/** Font size by name length so long names fit in full. */
export function nameFontSize(name: string): number {
  const n = name.length;
  if (n <= 18) return 34;
  if (n <= 32) return 28;
  if (n <= 55) return 23;
  if (n <= 90) return 19;
  return 16;
}

/**
 * How the product photo sits in its frame on the card. The photo is first sized to the frame —
 * `cover` fills it, `contain` fits the whole photo — then moved and zoomed freely: `x`/`y` is where
 * the photo's centre sits in the frame, in % (50/50 = centred), `zoom` 0.5–4. Wherever the photo
 * doesn't reach, the photo's own edge colour (or a soft blurred copy) fills the frame.
 */
export interface PhotoFrame {
  fit: 'cover' | 'contain';
  x: number;
  y: number;
  zoom: number;
  /** The photo's calm edge colour (when it has one): fills the frame instead of the blur. */
  bg?: string | undefined;
}

/** A new photo is shown whole (nothing cut off); "fill the frame" is the person's choice. */
export const DEFAULT_PHOTO_FRAME: PhotoFrame = { fit: 'contain', x: 50, y: 50, zoom: 1 };
export const PHOTO_ZOOM_MIN = 0.5;
export const PHOTO_ZOOM_MAX = 4;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** The photo's centre stays inside the frame, so it can't be lost off the card. */
const clampPos = (v: number) => clamp(v, 0, 100);
const clampZoom = (z: number) => clamp(z, PHOTO_ZOOM_MIN, PHOTO_ZOOM_MAX);

/** A point in the frame, in px from its top-left corner. */
export interface FramePoint {
  x: number;
  y: number;
}

/** One finger moved by (dx, dy) px in a box: the photo follows it, in any direction. */
export function dragFrame(
  frame: PhotoFrame,
  dx: number,
  dy: number,
  boxW: number,
  boxH: number,
): PhotoFrame {
  if (boxW <= 0 || boxH <= 0) return frame;
  return {
    ...frame,
    x: clampPos(frame.x + (dx / boxW) * 100),
    y: clampPos(frame.y + (dy / boxH) * 100),
  };
}

/**
 * Two fingers moved from `from` to `to`: spreading them zooms in, pinching zooms out, around the
 * point between the fingers (that part of the photo stays under them); moving both pans.
 */
export function pinchFrame(
  frame: PhotoFrame,
  from: readonly [FramePoint, FramePoint],
  to: readonly [FramePoint, FramePoint],
  boxW: number,
  boxH: number,
): PhotoFrame {
  const dist = (p: readonly [FramePoint, FramePoint]) =>
    Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  const mid = (p: readonly [FramePoint, FramePoint]) => ({
    x: (p[0].x + p[1].x) / 2,
    y: (p[0].y + p[1].y) / 2,
  });
  const d0 = dist(from);
  if (boxW <= 0 || boxH <= 0 || d0 < 1) return frame;
  const zoom = clampZoom(frame.zoom * (dist(to) / d0));
  const r = zoom / frame.zoom;
  const m0 = mid(from);
  const m1 = mid(to);
  const cx = (frame.x / 100) * boxW;
  const cy = (frame.y / 100) * boxH;
  return {
    ...frame,
    zoom,
    x: clampPos(((m1.x + (cx - m0.x) * r) / boxW) * 100),
    y: clampPos(((m1.y + (cy - m0.y) * r) / boxH) * 100),
  };
}

/** Zoom set from the slider (kept in range). */
export function zoomFrame(frame: PhotoFrame, zoom: number): PhotoFrame {
  return { ...frame, zoom: clampZoom(zoom) };
}

/** What gets saved: positions to 0.1%, zoom to 1%. */
export function roundFrame(frame: PhotoFrame): PhotoFrame {
  return {
    fit: frame.fit,
    x: Math.round(frame.x * 10) / 10,
    y: Math.round(frame.y * 10) / 10,
    zoom: Math.round(frame.zoom * 100) / 100,
    ...(frame.bg ? { bg: frame.bg } : {}),
  };
}

/** Keyboard: arrows move the photo 5% that way; + and − zoom by 10%. */
export function nudgeFrame(frame: PhotoFrame, key: string): PhotoFrame | undefined {
  const step = 5;
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  };
  const m = moves[key];
  if (m) return roundFrame({ ...frame, x: clampPos(frame.x + m[0]), y: clampPos(frame.y + m[1]) });
  if (key === '+' || key === '=') return roundFrame(zoomFrame(frame, frame.zoom + 0.1));
  if (key === '-') return roundFrame(zoomFrame(frame, frame.zoom - 0.1));
  return undefined;
}

/**
 * How tightly a full card is packed. The card has a fixed size, so when the photo, name and texts
 * don't fit, it steps through these levels until everything fits: the photo gets smaller first,
 * then the description and the ingredients lose lines (always whole lines, ending with "…").
 * The name, weight, price and brand are never cut.
 */
export interface CardSqueeze {
  /** Photo size as a share of its normal size. */
  photo: number;
  /** Max lines; 0 = hidden. */
  descriptionLines: number;
  ingredientLines: number;
}

const ROOMY: CardSqueeze = { photo: 1, descriptionLines: 3, ingredientLines: 4 };
const SQUEEZE: readonly CardSqueeze[] = [
  ROOMY,
  { photo: 0.85, descriptionLines: 3, ingredientLines: 3 },
  { photo: 0.75, descriptionLines: 2, ingredientLines: 3 },
  { photo: 0.75, descriptionLines: 2, ingredientLines: 2 },
  { photo: 0.62, descriptionLines: 2, ingredientLines: 2 },
  { photo: 0.62, descriptionLines: 1, ingredientLines: 2 },
  { photo: 0.62, descriptionLines: 1, ingredientLines: 1 },
  { photo: 0.55, descriptionLines: 0, ingredientLines: 1 },
  { photo: 0.55, descriptionLines: 0, ingredientLines: 0 },
];

export const MAX_SQUEEZE = SQUEEZE.length - 1;

export function cardSqueeze(level: number): CardSqueeze {
  return SQUEEZE[Math.min(MAX_SQUEEZE, Math.max(0, Math.floor(level)))] ?? ROOMY;
}
