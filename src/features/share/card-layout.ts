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
