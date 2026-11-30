import type { Language } from '../../config';
import {
  getTemplate,
  TEMPLATE_GROUPS,
  type PickerEditRecord,
  type PickerItemRecord,
  type TemplateGroupKey,
} from '../../data';
import { productLook, templateLook, type IllustrationName, type Look } from '../../ui/look';

/** One picture tile in "What do you make?": a built-in template or the person's own item. */
export interface PickerTile {
  /** `tpl:<templateKey>` or `my:<item id>`. */
  id: string;
  templateKey?: string | undefined;
  item?: PickerItemRecord | undefined;
  group: TemplateGroupKey;
  name: string;
  look: Look;
  /** Built-in tile the person hid (shown only while editing). */
  hidden: boolean;
  /** Built-in tile with the person's own name or picture. */
  edited: boolean;
  /** Every name it can be found by, normalised for search. */
  searchText: string;
}

export interface PickerSection {
  key: TemplateGroupKey;
  icon: IllustrationName;
  /** Visible tiles: built-in first, then the person's own. */
  tiles: PickerTile[];
  /** Built-in tiles the person hid. */
  hidden: PickerTile[];
}

/** Lower case, no accents/apostrophes, single spaces: "Олів’є" ≈ "олів'є" ≈ "олівє". */
export function normalizeSearch(text: string): string {
  return text
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’'ʼ`«»"“”]/g, '')
    .replace(/ё/g, 'е')
    .replace(/[\s\-–—_.,()]+/g, ' ')
    .trim();
}

const GROUP_KEYS = new Set<string>(TEMPLATE_GROUPS.map((g) => g.key));

/** Where an own item lives (an unknown section falls back to hot dishes). */
export function itemGroup(item: Pick<PickerItemRecord, 'group'>): TemplateGroupKey {
  return (GROUP_KEYS.has(item.group) ? item.group : 'kitchen') as TemplateGroupKey;
}

/** Sections with their tiles, the person's names/pictures and own items applied. */
export function pickerSections(
  lang: Language,
  edits: Readonly<Record<string, PickerEditRecord>> = {},
  items: readonly PickerItemRecord[] = [],
): PickerSection[] {
  return TEMPLATE_GROUPS.map((group) => {
    const tiles: PickerTile[] = [];
    const hidden: PickerTile[] = [];
    for (const key of group.templates as readonly string[]) {
      const template = getTemplate(key);
      if (!template) continue;
      const edit = edits[key];
      const tile: PickerTile = {
        id: `tpl:${key}`,
        templateKey: key,
        group: group.key,
        name: edit?.name?.trim() || template.names[lang],
        look: edit?.look ?? templateLook(key) ?? productLook({ kind: template.kind }),
        hidden: !!edit?.hidden,
        edited: !!(edit?.name || edit?.look),
        searchText: normalizeSearch([edit?.name ?? '', ...Object.values(template.names)].join(' ')),
      };
      (tile.hidden ? hidden : tiles).push(tile);
    }
    for (const item of items) {
      if (itemGroup(item) !== group.key) continue;
      tiles.push({
        id: `my:${item.id}`,
        item,
        group: group.key,
        name: item.name,
        look: item.look,
        hidden: false,
        edited: false,
        searchText: normalizeSearch(item.name),
      });
    }
    return { key: group.key, icon: group.icon, tiles, hidden };
  });
}

/**
 * Tiles whose names contain every word typed (any interface language counts). When no tile has
 * them all ("торт наполеон" — the tile is just "Наполеон"), the tiles matching the most of the
 * typed text come instead, so a natural phrase or a voice query still finds the product.
 */
export function searchTiles(sections: readonly PickerSection[], query: string): PickerTile[] {
  const words = normalizeSearch(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const first = words[0] ?? '';
  const scored: { tile: PickerTile; matched: number; score: number; starts: boolean }[] = [];
  const seen = new Set<string>();
  for (const section of sections) {
    for (const tile of section.tiles) {
      if (seen.has(tile.id)) continue;
      seen.add(tile.id);
      const hits = words.filter((w) => tile.searchText.includes(w));
      if (!hits.length) continue;
      scored.push({
        tile,
        matched: hits.length,
        score: hits.reduce((sum, w) => sum + w.length, 0),
        starts: normalizeSearch(tile.name).startsWith(first),
      });
    }
  }
  const full = scored.filter((s) => s.matched === words.length);
  if (full.length) {
    // Names that start with the query first.
    return full.sort((a, b) => Number(b.starts) - Number(a.starts)).map((s) => s.tile);
  }
  // Partial: only words of 3+ letters count, best match (most typed letters found) first.
  const best = Math.max(0, ...scored.map((s) => s.score));
  return scored.filter((s) => s.score >= 3 && s.score === best).map((s) => s.tile);
}
