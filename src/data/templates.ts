import type { Language } from '../config';
import type { IngredientKind, Unit } from '../domain';
import raw from './seed/templates.json';

export interface TemplateLine {
  seedKey: string;
  qty: string;
  unit: Unit;
}

/**
 * Product template (TZ §7 feature 8): typical ingredients, quantities, time and packaging,
 * WITHOUT prices. Quantities are examples ("change them to yours").
 */
export interface Template {
  key: string;
  names: Record<Language, string>;
  kind: IngredientKind;
  yieldQty: string;
  yieldUnit: Unit;
  activeMinutes: string;
  lines: TemplateLine[];
  packaging: TemplateLine[];
}

export const TEMPLATES: readonly Template[] = raw as Template[];

export function getTemplate(key: string): Template | undefined {
  return TEMPLATES.find((t) => t.key === key);
}

/** Onboarding cards "What do you make?" (TZ §6): each opens a template. */
export const ONBOARDING_TEMPLATES = ['cake', 'cookies', 'soy_candle', 'soap', 'blank'] as const;
