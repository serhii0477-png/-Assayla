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

/**
 * "What do you make?" (TZ §6 step 2): every template except `blank` (the "skip" button), grouped
 * so a cook finds theirs fast. Group titles: `onboarding.pick.groups.<key>`.
 */
export const TEMPLATE_GROUPS = [
  {
    key: 'desserts',
    templates: ['cake', 'honey_cake', 'bento_cake', 'cheesecake', 'tiramisu', 'pavlova', 'candies'],
  },
  {
    key: 'baking',
    templates: [
      'cupcakes',
      'muffins',
      'cookies',
      'macarons',
      'brownies',
      'gingerbread',
      'cinnamon_rolls',
      'eclairs',
      'bread',
    ],
  },
  { key: 'kitchen', templates: ['varenyky', 'syrniki', 'pizza', 'granola'] },
  { key: 'crafts', templates: ['soy_candle', 'soap', 'reed_diffuser'] },
] as const;
