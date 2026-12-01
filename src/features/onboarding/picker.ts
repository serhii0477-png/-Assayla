import type { Language } from '../../config';
import {
  getTemplate,
  TEMPLATE_GROUPS,
  type PickerEditRecord,
  type PickerItemRecord,
  type PickerSectionRecord,
  type SettingsRecord,
} from '../../data';
import {
  productLook,
  templateLook,
  type IllustrationName,
  type Look,
  type Tone,
} from '../../ui/look';

/** One picture tile in "What are we working on?": a built-in template or the person's own item. */
export interface PickerTile {
  /** `tpl:<templateKey>` or `my:<item id>`. */
  id: string;
  templateKey?: string | undefined;
  item?: PickerItemRecord | undefined;
  /** Section key: a built-in group key or `my:<section id>`. */
  group: string;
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
  /** Built-in group key, or `my:<id>` for the person's own section. */
  key: string;
  /** The person's own section (title = its name); built-in titles come from i18n. */
  own?: PickerSectionRecord | undefined;
  icon: IllustrationName;
  /** Colour of the section picture (own: chosen; built-in: of its first tile). */
  tone?: Tone | undefined;
  /** Visible tiles: built-in first, then the person's own. */
  tiles: PickerTile[];
  /** Built-in tiles the person hid. */
  hidden: PickerTile[];
}

/** The person's own sections, the order of all sections and the built-in ones they hid. */
export interface PickerLayout {
  sections?: readonly PickerSectionRecord[] | undefined;
  order?: readonly string[] | undefined;
  hidden?: readonly string[] | undefined;
}

export const ownSectionKey = (id: string) => `my:${id}`;

export const layoutOf = (
  s:
    | Pick<SettingsRecord, 'pickerSections' | 'pickerSectionOrder' | 'pickerHiddenSections'>
    | undefined,
): PickerLayout => ({
  sections: s?.pickerSections,
  order: s?.pickerSectionOrder,
  hidden: s?.pickerHiddenSections,
});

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

/** Where an own item lives: its section if it still exists, otherwise hot dishes. */
export function itemGroup(
  item: Pick<PickerItemRecord, 'group'>,
  sections: readonly Pick<PickerSectionRecord, 'id'>[] = [],
): string {
  if (GROUP_KEYS.has(item.group)) return item.group;
  if (sections.some((s) => ownSectionKey(s.id) === item.group)) return item.group;
  return 'kitchen';
}

/** Section keys in display order: the saved order first, then new ones (built-in, then own). */
export function sectionOrder(layout: PickerLayout = {}): string[] {
  const all = [
    ...TEMPLATE_GROUPS.map((g) => g.key as string),
    ...(layout.sections ?? []).map((s) => ownSectionKey(s.id)),
  ];
  const known = new Set(all);
  const saved = (layout.order ?? []).filter((k) => known.has(k));
  return [...new Set([...saved, ...all])];
}

/** Moves a section one step up/down or to the start/end (within the visible ones). */
export function moveSection(
  order: readonly string[],
  key: string,
  to: 'up' | 'down' | 'first' | 'last',
): string[] {
  const i = order.indexOf(key);
  if (i < 0) return [...order];
  const rest = order.filter((k) => k !== key);
  const at =
    to === 'first'
      ? 0
      : to === 'last'
        ? rest.length
        : to === 'up'
          ? Math.max(0, i - 1)
          : Math.min(rest.length, i + 1);
  rest.splice(at, 0, key);
  return rest;
}

/**
 * Sections with their tiles — the person's names/pictures, own items, own sections, order and
 * hidden sections applied. Hidden built-in sections are left out (see `hiddenSections`).
 */
export function pickerSections(
  lang: Language,
  edits: Readonly<Record<string, PickerEditRecord>> = {},
  items: readonly PickerItemRecord[] = [],
  layout: PickerLayout = {},
): PickerSection[] {
  const hiddenKeys = new Set(layout.hidden ?? []);
  const own = layout.sections ?? [];
  const byKey = new Map<string, PickerSection>();
  for (const group of TEMPLATE_GROUPS) {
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
    byKey.set(group.key, { key: group.key, icon: group.icon, tiles, hidden });
  }
  for (const s of own) {
    byKey.set(ownSectionKey(s.id), {
      key: ownSectionKey(s.id),
      own: s,
      icon: s.look.illustration,
      tone: s.look.tone,
      tiles: [],
      hidden: [],
    });
  }
  for (const item of items) {
    const section = byKey.get(itemGroup(item, own));
    section?.tiles.push({
      id: `my:${item.id}`,
      item,
      group: section.key,
      name: item.name,
      look: item.look,
      hidden: false,
      edited: false,
      searchText: normalizeSearch(item.name),
    });
  }
  return sectionOrder(layout)
    .filter((k) => !hiddenKeys.has(k))
    .flatMap((k) => {
      const section = byKey.get(k);
      if (!section) return [];
      section.tone ??= section.tiles[0]?.look.tone ?? section.hidden[0]?.look.tone;
      return [section];
    });
}

/** Built-in sections the person hid (to bring back while editing). */
export function hiddenSections(layout: PickerLayout = {}): string[] {
  return (layout.hidden ?? []).filter((k) => GROUP_KEYS.has(k));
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
