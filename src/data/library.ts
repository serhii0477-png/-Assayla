import { SUPPORTED_LANGUAGES, type Language } from '../config';
import type { IngredientKind, LexiconEntry, Unit } from '../domain';
import { stem } from '../domain';
import seed from './seed/ingredients.json';
import type { IngredientRecord } from './schema';

/** One entry of the built-in ingredient library (no prices; see docs/SEED_SOURCES.md). */
export interface LibraryItem {
  seedKey: string;
  category: IngredientKind;
  names: Record<Language, string>;
  synonyms: Record<Language, string[]>;
  pack: { qty: string; unit: Unit };
  densityGPerMl?: string;
  gramsPerPiece?: string;
  /** USDA FoodData Central ids backing density / piece weight (details: docs/SEED_SOURCES.md). */
  usdaFdcIds?: number[];
}

export const LIBRARY: readonly LibraryItem[] = seed as LibraryItem[];
const BY_KEY = new Map(LIBRARY.map((i) => [i.seedKey, i]));

export function libraryItem(seedKey: string | undefined): LibraryItem | undefined {
  return seedKey ? BY_KEY.get(seedKey) : undefined;
}

/**
 * Name to show: library ingredients follow the interface language unless the user renamed them
 * (TZ §4: "name may be localized from the library").
 */
export function ingredientDisplayName(
  ing: Pick<IngredientRecord, 'name' | 'seedKey'>,
  lang: Language,
): string {
  const item = libraryItem(ing.seedKey);
  if (item && (ing.name === '' || SUPPORTED_LANGUAGES.some((l) => ing.name === item.names[l]))) {
    return item.names[lang];
  }
  return ing.name;
}

/** Lexicon for the text parser: user ingredients first (their ids), then the library (seed keys). */
export function buildLexicon(
  userIngredients: readonly Pick<IngredientRecord, 'id' | 'name' | 'seedKey'>[],
  lang: Language,
): LexiconEntry[] {
  const used = new Set<string>();
  const entries: LexiconEntry[] = [];
  for (const ing of userIngredients) {
    const item = libraryItem(ing.seedKey);
    if (item) used.add(item.seedKey);
    const names = [ingredientDisplayName(ing, lang), ing.name];
    if (item) names.push(...libraryNames(item, lang));
    entries.push({ id: ing.id, names: names.filter(Boolean) });
  }
  for (const item of LIBRARY) {
    if (!used.has(item.seedKey))
      entries.push({ id: `lib:${item.seedKey}`, names: libraryNames(item, lang) });
  }
  return entries;
}

/** Names in the interface language first, then English, then the other languages. */
function libraryNames(item: LibraryItem, lang: Language): string[] {
  const rest = SUPPORTED_LANGUAGES.filter((l) => l !== lang && l !== 'en');
  const order: Language[] = lang === 'en' ? [lang, ...rest] : [lang, 'en', ...rest];
  return order.flatMap((l) => [item.names[l], ...item.synonyms[l]]);
}

/** Simple search for the "add ingredient" suggestions. */
export function searchLibrary(query: string, lang: Language, limit = 8): LibraryItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const qStem = stem(q);
  const scored: { item: LibraryItem; score: number }[] = [];
  for (const item of LIBRARY) {
    const names = libraryNames(item, lang).map((n) => n.toLowerCase());
    let score = 0;
    if (names.some((n) => n === q)) score = 3;
    else if (names.some((n) => n.startsWith(q) || n.startsWith(qStem))) score = 2;
    else if (names.some((n) => n.includes(q))) score = 1;
    if (score) scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.item.names[lang].localeCompare(b.item.names[lang]))
    .slice(0, limit)
    .map((s) => s.item);
}
