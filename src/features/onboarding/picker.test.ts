import { describe, expect, it } from 'vitest';
import { TEMPLATE_GROUPS, TEMPLATES, type PickerItemRecord } from '../../data';
import { templateLook } from '../../ui/look';
import { itemGroup, normalizeSearch, pickerSections, searchTiles } from './picker';

const item = (over: Partial<PickerItemRecord> = {}): PickerItemRecord => ({
  id: 'own1',
  group: 'holiday',
  name: 'Великодній кошик',
  look: { illustration: 'gift', tone: 'mint' },
  createdAt: '2026-11-30T10:00:00.000Z',
  ...over,
});

describe('"What do you make?" sections', () => {
  it('12 sections; every template (except blank) once, each with its own picture', () => {
    const sections = pickerSections('uk');
    expect(sections.map((s) => s.key)).toEqual([
      'holiday',
      'desserts',
      'portion',
      'baking',
      'frozen',
      'kitchen',
      'catering',
      'salads',
      'preserves',
      'healthy',
      'gifts',
      'crafts',
    ]);
    const shown = sections.flatMap((s) => s.tiles.map((t) => t.templateKey));
    expect(shown).toHaveLength(TEMPLATES.length - 1);
    for (const t of TEMPLATES) {
      if (t.key !== 'blank') expect(templateLook(t.key), t.key).toBeDefined();
    }
    expect(sections.find((s) => s.key === 'holiday')?.tiles.map((t) => t.name)).toContain('Паска');
    expect(TEMPLATE_GROUPS.every((g) => g.templates.length >= 3)).toBe(true);
  });

  it('applies the person’s name, picture and hiding to built-in tiles', () => {
    const sections = pickerSections('uk', {
      paska: { name: 'Паска бабусина', look: { illustration: 'bread', tone: 'rose' } },
      kutia: { hidden: true },
    });
    const holiday = sections[0];
    const paska = holiday?.tiles.find((t) => t.templateKey === 'paska');
    expect(paska).toMatchObject({
      name: 'Паска бабусина',
      look: { illustration: 'bread', tone: 'rose' },
      edited: true,
    });
    expect(holiday?.tiles.some((t) => t.templateKey === 'kutia')).toBe(false);
    expect(holiday?.hidden.map((t) => t.templateKey)).toEqual(['kutia']);
  });

  it('own items go to their section, after the built-in tiles; unknown section → hot dishes', () => {
    const sections = pickerSections('uk', {}, [item(), item({ id: 'x', group: 'gone' })]);
    expect(sections[0]?.tiles.at(-1)).toMatchObject({ id: 'my:own1', name: 'Великодній кошик' });
    expect(sections.find((s) => s.key === 'kitchen')?.tiles.at(-1)?.id).toBe('my:x');
    expect(itemGroup({ group: 'salads' })).toBe('salads');
  });
});

describe('quick search', () => {
  const sections = pickerSections('uk', {}, [item()]);

  it('ignores case, accents and apostrophes', () => {
    expect(normalizeSearch('  Олів’є ')).toBe('олівє');
    expect(normalizeSearch("ОЛІВ'Є")).toBe('олівє');
    expect(normalizeSearch('Crêpes  with—meat')).toBe('crepes with meat');
  });

  it('finds by any word, in any interface language, and own items too', () => {
    expect(searchTiles(sections, 'паск').map((t) => t.templateKey)).toEqual([
      'paska',
      'cheese_paska',
    ]);
    expect(searchTiles(sections, 'борщ').map((t) => t.templateKey)).toEqual(['borscht']);
    expect(searchTiles(sections, 'olivier').map((t) => t.templateKey)).toEqual(['olivier']);
    expect(searchTiles(sections, 'олівє').map((t) => t.templateKey)).toEqual(['olivier']);
    expect(searchTiles(sections, 'кошик').map((t) => t.id)).toEqual(['my:own1']);
    expect(searchTiles(sections, 'варен з').map((t) => t.templateKey)).toEqual([
      'varenyky',
      'varenyky_potato',
    ]);
  });

  it('empty query → nothing; nonsense → nothing', () => {
    expect(searchTiles(sections, '  ')).toEqual([]);
    expect(searchTiles(sections, 'zzzxq')).toEqual([]);
  });
});

describe('quick search — natural phrases', () => {
  const sections = pickerSections('uk');
  it('"торт наполеон" finds Napoleon (the tile has no word "торт")', () => {
    expect(searchTiles(sections, 'торт Наполеон').map((t) => t.templateKey)).toEqual(['napoleon']);
  });
  it('"зробити пельмені" finds pelmeni', () => {
    expect(searchTiles(sections, 'зробити пельмені').map((t) => t.templateKey)).toEqual([
      'pelmeni',
    ]);
  });
});
