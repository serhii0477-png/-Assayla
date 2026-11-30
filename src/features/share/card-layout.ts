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
 * How the product photo sits in its frame on the card:
 * `cover` fills the frame (the person drags to choose what is visible and can zoom),
 * `contain` shows the whole photo, centred, over a soft blurred copy of itself.
 * `x`/`y` — the visible point of the photo in % (50/50 = centre), `zoom` 1–3.
 */
export interface PhotoFrame {
  fit: 'cover' | 'contain';
  x: number;
  y: number;
  zoom: number;
}

export const DEFAULT_PHOTO_FRAME: PhotoFrame = { fit: 'cover', x: 50, y: 50, zoom: 1 };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Dragging the photo by (dx, dy) px inside a box: the picture follows the finger. */
export function dragFrame(
  frame: PhotoFrame,
  dx: number,
  dy: number,
  boxW: number,
  boxH: number,
): PhotoFrame {
  if (frame.fit !== 'cover' || boxW <= 0 || boxH <= 0) return frame;
  const k = 100 / frame.zoom;
  return {
    ...frame,
    x: Math.round(clamp(frame.x - (dx / boxW) * k, 0, 100) * 10) / 10,
    y: Math.round(clamp(frame.y - (dy / boxH) * k, 0, 100) * 10) / 10,
  };
}

/** Keyboard: arrows move the photo by 5% (the picture moves in the arrow's direction). */
export function nudgeFrame(frame: PhotoFrame, key: string): PhotoFrame | undefined {
  const step = 5;
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [step, 0],
    ArrowRight: [-step, 0],
    ArrowUp: [0, step],
    ArrowDown: [0, -step],
  };
  const m = moves[key];
  if (!m || frame.fit !== 'cover') return undefined;
  return { ...frame, x: clamp(frame.x + m[0], 0, 100), y: clamp(frame.y + m[1], 0, 100) };
}
