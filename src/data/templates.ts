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
 * so a cook finds theirs fast. Sections start folded; each opens into picture tiles.
 * Group titles: `onboarding.pick.groups.<key>`; `icon` is the section's picture.
 */
export const TEMPLATE_GROUPS = [
  {
    key: 'holiday',
    icon: 'paska',
    templates: [
      'paska',
      'cheese_paska',
      'kutia',
      'gingerbread_house',
      'number_cake',
      'wedding_cake',
      'stollen',
    ],
  },
  {
    key: 'desserts',
    icon: 'cake',
    templates: [
      'cake',
      'honey_cake',
      'napoleon',
      'bento_cake',
      'cheesecake',
      'tiramisu',
      'pavlova',
    ],
  },
  {
    key: 'portion',
    icon: 'glass',
    templates: [
      'mousse_cakes',
      'fruit_tart',
      'panna_cotta',
      'trifle',
      'chocolate_mousse',
      'cake_pops',
    ],
  },
  {
    key: 'baking',
    icon: 'cupcake',
    templates: [
      'cupcakes',
      'muffins',
      'cookies',
      'macarons',
      'brownies',
      'gingerbread',
      'cinnamon_rolls',
      'eclairs',
      'croissants',
      'pyrizhky',
      'apple_pie',
      'bread',
    ],
  },
  {
    key: 'frozen',
    icon: 'dumpling',
    templates: [
      'pelmeni',
      'varenyky',
      'varenyky_potato',
      'holubtsi',
      'crepes_meat',
      'cutlets',
      'syrniki',
    ],
  },
  {
    key: 'kitchen',
    icon: 'pot',
    templates: ['borscht', 'plov', 'lasagna', 'quiche', 'baked_chicken', 'pizza'],
  },
  {
    key: 'catering',
    icon: 'skewer',
    templates: ['canapes', 'tartlets', 'bruschetta', 'mini_burgers', 'cheese_plate', 'meat_plate'],
  },
  {
    key: 'salads',
    icon: 'bowl',
    templates: ['olivier', 'shuba', 'caesar', 'greek_salad', 'vinegret', 'liver_pate', 'hummus'],
  },
  {
    key: 'preserves',
    icon: 'jar',
    templates: ['strawberry_jam', 'apricot_jam', 'tkemali', 'pesto', 'pickled_cucumbers', 'lecho'],
  },
  {
    key: 'healthy',
    icon: 'leaf',
    templates: ['bowl', 'granola', 'energy_bars', 'gf_brownie', 'vegan_muffins', 'day_ration'],
  },
  {
    key: 'gifts',
    icon: 'gift',
    templates: ['macarons_box', 'choco_strawberries', 'gingerbread_set', 'candies', 'candy_bar'],
  },
  { key: 'crafts', icon: 'candle', templates: ['soy_candle', 'soap', 'reed_diffuser'] },
] as const;

export type TemplateGroupKey = (typeof TEMPLATE_GROUPS)[number]['key'];
export const TEMPLATE_GROUP_KEYS = TEMPLATE_GROUPS.map<TemplateGroupKey>((g) => g.key);
