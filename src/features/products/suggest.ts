import type { Language } from '../../config';
import {
  libraryItem,
  TEMPLATE_GROUPS,
  TEMPLATES,
  type IngredientRecord,
  type RecipeRecord,
  type Template,
} from '../../data';
import type { Unit } from '../../domain';
import { normalizeSearch } from '../onboarding/picker';

/** One suggested ingredient: a typical amount, and where the idea comes from. */
export interface Suggestion {
  seedKey: string;
  qty: string;
  unit: Unit;
  /** Higher = more typical for this product. */
  score: number;
  /** The most similar built-in product that has it (shown as "as in «Honey cake»"). */
  fromTemplate: string;
}

const LIMIT = 12;

/** Words that don't tell what a product is ("cake" alone would match every cake). */
function nameWords(name: string): string[] {
  return normalizeSearch(name)
    .split(' ')
    .filter((w) => w.length >= 4);
}

/**
 * "Suggest ingredients" — offline, from the 78 built-in products: the product's own template
 * (lines the person removed or hasn't added yet), products with a similar name in any language,
 * products that already share ingredients with it, and its section. Ingredients already in the
 * product are never suggested; the person ticks what to add.
 */
export function suggestIngredients(
  recipe: Pick<RecipeRecord, 'name' | 'kind' | 'templateKey' | 'lines' | 'packaging'>,
  ingredients: readonly Pick<IngredientRecord, 'id' | 'seedKey'>[],
  target: 'lines' | 'packaging',
  limit = LIMIT,
): Suggestion[] {
  const seedOf = new Map(ingredients.map((i) => [i.id, i.seedKey]));
  const have = new Set(
    [...recipe.lines, ...recipe.packaging].flatMap((l) =>
      l.kind === 'ingredient' ? [seedOf.get(l.refId) ?? `id:${l.refId}`] : [],
    ),
  );
  const mine = new Set(
    recipe.lines.flatMap((l) => (l.kind === 'ingredient' ? [seedOf.get(l.refId) ?? ''] : [])),
  );
  mine.delete('');

  const templates = TEMPLATES.filter(
    (t) =>
      t.key !== 'blank' &&
      (recipe.kind === 'food'
        ? t.kind === 'food'
        : t.kind === recipe.kind || recipe.kind === 'other'),
  );
  const weight = new Map<string, number>();
  const bump = (key: string, w: number) => weight.set(key, (weight.get(key) ?? 0) + w);

  // 1. Its own template.
  if (recipe.templateKey && recipe.templateKey !== 'blank') bump(recipe.templateKey, 6);
  // 2. Similar names (every interface language counts).
  const words = nameWords(recipe.name);
  if (words.length) {
    for (const t of templates) {
      // Best language: how many typed words it has × how fully its own name is covered
      // ("Пельмені домашні" → Pelmeni fully, "Домашній хліб" only half).
      let best = 0;
      for (const name of Object.values(t.names)) {
        const text = normalizeSearch(name);
        const own = nameWords(name);
        const hits = words.filter((w) => text.includes(w)).length;
        const covered = own.filter((o) => words.some((w) => o.includes(w) || w.includes(o))).length;
        if (hits)
          best = Math.max(best, hits * (own.length ? Math.max(covered, 1) / own.length : 1));
      }
      if (best) bump(t.key, 3 * best);
    }
  }
  // 3. Products that already share ingredients with it.
  if (mine.size >= 2) {
    for (const t of templates) {
      const theirs = new Set(t.lines.map((l) => l.seedKey));
      let common = 0;
      for (const k of mine) if (theirs.has(k)) common++;
      const jaccard = common / (mine.size + theirs.size - common);
      if (jaccard >= 0.2) bump(t.key, 5 * jaccard);
    }
  }
  // 4. Its section (a little).
  const group = TEMPLATE_GROUPS.find((g) =>
    (g.templates as readonly string[]).includes(recipe.templateKey ?? ''),
  );
  for (const key of group?.templates ?? []) bump(key, 0.5);

  // Nothing to go on (an empty product with an unknown name): the most common basics.
  if (!weight.size) for (const t of templates) bump(t.key, 0.1);

  const byKey = new Map<string, Template>(TEMPLATES.map((t) => [t.key, t]));
  const scored = new Map<string, Suggestion & { best: number }>();
  for (const [key, w] of weight) {
    const t = byKey.get(key);
    if (!t) continue;
    for (const line of target === 'lines' ? t.lines : t.packaging) {
      if (have.has(line.seedKey) || !libraryItem(line.seedKey)) continue;
      const prev = scored.get(line.seedKey);
      if (!prev) {
        scored.set(line.seedKey, {
          seedKey: line.seedKey,
          qty: line.qty,
          unit: line.unit,
          score: w,
          fromTemplate: key,
          best: w,
        });
      } else {
        prev.score += w;
        // Amount and "as in …" from the most similar product.
        if (w > prev.best)
          Object.assign(prev, { qty: line.qty, unit: line.unit, fromTemplate: key, best: w });
      }
    }
  }
  return [...scored.values()]
    .sort((a, b) => b.score - a.score || a.seedKey.localeCompare(b.seedKey))
    .slice(0, limit)
    .map(({ best: _best, ...s }) => s);
}

/** Name of the template a suggestion comes from, in the interface language. */
export function templateName(key: string, lang: Language): string {
  return TEMPLATES.find((t) => t.key === key)?.names[lang] ?? key;
}
