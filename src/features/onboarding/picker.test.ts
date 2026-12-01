import { describe, expect, it } from 'vitest';
import { TEMPLATE_GROUPS, TEMPLATES, type PickerItemRecord } from '../../data';
import { templateLook } from '../../ui/look';
import {
  hiddenSections,
  itemGroup,
  moveSection,
  normalizeSearch,
  pickerSections,
  searchTiles,
  sectionOrder,
} from './picker';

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

describe('section order, own sections, hidden sections', () => {
  const own = {
    id: 's1',
    name: 'Торти на замовлення',
    look: { illustration: 'gift' as const, tone: 'mint' as const },
    createdAt: '2026-12-01T10:00:00.000Z',
  };

  it('own sections come after the built-in ones; a saved order wins; unknown keys are dropped', () => {
    expect(sectionOrder({ sections: [own] }).at(-1)).toBe('my:s1');
    const order = sectionOrder({ sections: [own], order: ['my:s1', 'gone', 'salads'] });
    expect(order.slice(0, 3)).toEqual(['my:s1', 'salads', 'holiday']);
    expect(order).toHaveLength(13);
  });

  it('moves one step, to the top and to the bottom', () => {
    const o = ['a', 'b', 'c', 'd'];
    expect(moveSection(o, 'c', 'up')).toEqual(['a', 'c', 'b', 'd']);
    expect(moveSection(o, 'b', 'down')).toEqual(['a', 'c', 'b', 'd']);
    expect(moveSection(o, 'c', 'first')).toEqual(['c', 'a', 'b', 'd']);
    expect(moveSection(o, 'a', 'last')).toEqual(['b', 'c', 'd', 'a']);
    expect(moveSection(o, 'a', 'up')).toEqual(o);
    expect(moveSection(o, 'x', 'up')).toEqual(o);
  });

  it('own items live in own sections; hidden built-in sections are left out', () => {
    const sections = pickerSections('uk', {}, [item({ group: 'my:s1', name: 'Торт «Мрія»' })], {
      sections: [own],
      hidden: ['salads'],
    });
    expect(sections.map((s) => s.key)).not.toContain('salads');
    const mine = sections.find((s) => s.key === 'my:s1');
    expect(mine).toMatchObject({ own, icon: 'gift', tone: 'mint' });
    expect(mine?.tiles.map((t) => t.name)).toEqual(['Торт «Мрія»']);
    expect(hiddenSections({ hidden: ['salads', 'my:zzz'] })).toEqual(['salads']);
    // A deleted own section: its items fall back to hot dishes.
    expect(itemGroup({ group: 'my:gone' }, [own])).toBe('kitchen');
  });
});
