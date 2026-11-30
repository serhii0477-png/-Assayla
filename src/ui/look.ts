/** Picture and pastel tone of a product (variant 3 design). */

import { ILLUSTRATIONS, TONES } from '../data/looks';

export { ILLUSTRATIONS, TONES };

export type IllustrationName = (typeof ILLUSTRATIONS)[number];

export type Tone = (typeof TONES)[number];

export const TONE_BG: Record<Tone, string> = {
  peach: 'bg-peach',
  lavender: 'bg-lavender',
  mint: 'bg-mint',
  butter: 'bg-butter',
  rose: 'bg-rose',
  sky: 'bg-sky',
};

const BY_TEMPLATE: Record<string, [IllustrationName, Tone]> = {
  cake: ['cake', 'peach'],
  cupcakes: ['cupcake', 'rose'],
  cookies: ['cookie', 'butter'],
  cheesecake: ['slice', 'butter'],
  gingerbread: ['gingerbread', 'peach'],
  candies: ['bonbon', 'rose'],
  soy_candle: ['candle', 'lavender'],
  soap: ['soap', 'mint'],
  reed_diffuser: ['diffuser', 'sky'],
  honey_cake: ['cake', 'butter'],
  bento_cake: ['cake', 'rose'],
  tiramisu: ['slice', 'lavender'],
  pavlova: ['cake', 'sky'],
  macarons: ['macaron', 'rose'],
  brownies: ['brownie', 'peach'],
  muffins: ['cupcake', 'lavender'],
  cinnamon_rolls: ['roll', 'butter'],
  eclairs: ['eclair', 'lavender'],
  bread: ['bread', 'butter'],
  varenyky: ['dumpling', 'mint'],
  syrniki: ['pancakes', 'peach'],
  pizza: ['pizza', 'rose'],
  granola: ['jar', 'mint'],
  // 1.0.6 sections
  paska: ['paska', 'butter'],
  cheese_paska: ['paska', 'sky'],
  kutia: ['bowl', 'butter'],
  gingerbread_house: ['house', 'peach'],
  number_cake: ['cake', 'lavender'],
  wedding_cake: ['cake', 'sky'],
  stollen: ['bread', 'rose'],
  napoleon: ['slice', 'peach'],
  mousse_cakes: ['slice', 'rose'],
  fruit_tart: ['tart', 'butter'],
  panna_cotta: ['glass', 'sky'],
  trifle: ['glass', 'rose'],
  cake_pops: ['bonbon', 'lavender'],
  chocolate_mousse: ['glass', 'peach'],
  croissants: ['croissant', 'butter'],
  pyrizhky: ['roll', 'mint'],
  apple_pie: ['slice', 'mint'],
  pelmeni: ['dumpling', 'sky'],
  varenyky_potato: ['dumpling', 'butter'],
  holubtsi: ['roll', 'rose'],
  crepes_meat: ['pancakes', 'butter'],
  cutlets: ['drumstick', 'peach'],
  borscht: ['pot', 'rose'],
  plov: ['pot', 'butter'],
  lasagna: ['slice', 'butter'],
  quiche: ['tart', 'mint'],
  baked_chicken: ['drumstick', 'butter'],
  canapes: ['skewer', 'mint'],
  tartlets: ['tart', 'sky'],
  bruschetta: ['bread', 'peach'],
  mini_burgers: ['burger', 'butter'],
  cheese_plate: ['platter', 'butter'],
  meat_plate: ['platter', 'rose'],
  olivier: ['bowl', 'mint'],
  shuba: ['bowl', 'rose'],
  caesar: ['bowl', 'sky'],
  liver_pate: ['jar', 'peach'],
  hummus: ['jar', 'butter'],
  vinegret: ['bowl', 'lavender'],
  greek_salad: ['bowl', 'peach'],
  strawberry_jam: ['jar', 'rose'],
  apricot_jam: ['jar', 'peach'],
  tkemali: ['jar', 'lavender'],
  pesto: ['jar', 'mint'],
  pickled_cucumbers: ['jar', 'sky'],
  lecho: ['jar', 'butter'],
  bowl: ['bowl', 'mint'],
  energy_bars: ['leaf', 'butter'],
  gf_brownie: ['brownie', 'mint'],
  vegan_muffins: ['cupcake', 'mint'],
  day_ration: ['leaf', 'sky'],
  macarons_box: ['gift', 'rose'],
  choco_strawberries: ['strawberry', 'rose'],
  gingerbread_set: ['gift', 'peach'],
  candy_bar: ['gift', 'lavender'],
};

const BY_KIND: Record<string, [IllustrationName, Tone]> = {
  food: ['slice', 'peach'],
  candle: ['candle', 'lavender'],
  soap: ['soap', 'mint'],
  other: ['jar', 'butter'],
};

export interface Look {
  illustration: IllustrationName;
  tone: Tone;
}

/** The built-in picture of a template (before any change the person made). */
export function templateLook(templateKey: string): Look | undefined {
  const found = BY_TEMPLATE[templateKey];
  return found ? { illustration: found[0], tone: found[1] } : undefined;
}

/**
 * Picture and pastel tone for a product: the one the person chose, otherwise by its template,
 * otherwise by its kind.
 */
export function productLook(p: {
  templateKey?: string | undefined;
  kind: string;
  look?: Look | undefined;
}): Look {
  if (p.look) return p.look;
  const [illustration, tone] = (p.templateKey && BY_TEMPLATE[p.templateKey]) ||
    BY_KIND[p.kind] || ['jar', 'butter'];
  return { illustration, tone };
}

export function isIllustration(name: string): name is IllustrationName {
  return (ILLUSTRATIONS as readonly string[]).includes(name);
}
