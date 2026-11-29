/** Picture and pastel tone of a product (variant 3 design). */

export type IllustrationName =
  | 'cake'
  | 'slice'
  | 'cupcake'
  | 'cookie'
  | 'gingerbread'
  | 'bonbon'
  | 'candle'
  | 'soap'
  | 'diffuser'
  | 'jar'
  | 'macaron'
  | 'bread'
  | 'pizza'
  | 'dumpling'
  | 'roll'
  | 'eclair'
  | 'brownie'
  | 'pancakes';

export type Tone = 'peach' | 'lavender' | 'mint' | 'butter' | 'rose' | 'sky';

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
};

const BY_KIND: Record<string, [IllustrationName, Tone]> = {
  food: ['slice', 'peach'],
  candle: ['candle', 'lavender'],
  soap: ['soap', 'mint'],
  other: ['jar', 'butter'],
};

/** Picture and pastel tone for a product: by its template, otherwise by its kind. */
export function productLook(p: { templateKey?: string | undefined; kind: string }): {
  illustration: IllustrationName;
  tone: Tone;
} {
  const [illustration, tone] = (p.templateKey && BY_TEMPLATE[p.templateKey]) ||
    BY_KIND[p.kind] || ['jar', 'butter'];
  return { illustration, tone };
}
