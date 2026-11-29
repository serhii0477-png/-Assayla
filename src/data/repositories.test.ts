// @vitest-environment node
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { analyzeRecipe, computeImpact, dec } from '../domain';
import { loadCalcContext } from './calc-context';
import { createDatabase, type AssaylaDB } from './db';
import { toIngredient, toRecipe } from './mappers';
import { CycleError, RecordNotFoundError, initDatabase, repositories } from './repositories';
import type { RecipeRecord } from './schema';

let db: AssaylaDB;
let repo: ReturnType<typeof repositories>;
let n = 0;

beforeEach(async () => {
  n += 1;
  db = createDatabase(`repo-test-${Date.now()}-${n}`);
  await initDatabase(db, 'uk-UA');
  repo = repositories(db);
});

afterEach(async () => {
  db.close();
  await db.delete();
});

const baseRecipe = (name: string, lines: RecipeRecord['lines'] = []) => ({
  name,
  kind: 'food' as const,
  yieldQty: '1',
  yieldUnit: 'pcs' as const,
  lines,
  packaging: [],
  activeMinutes: '0',
  hiddenTimePct: 0,
  utilitiesPerBatch: '0',
  overheadPct: 0,
});

describe('ingredients', () => {
  it('records price history on every price change', async () => {
    const flour = await repo.ingredients.create({
      name: 'Борошно',
      kind: 'food',
      purchaseQty: '1000',
      purchaseUnit: 'g',
      purchasePrice: '30',
    });
    expect(flour.priceHistory).toHaveLength(1);

    const { before, after } = await repo.ingredients.update(flour.id, { purchasePrice: '36' });
    expect(before.purchasePrice).toBe('30');
    expect(after.priceHistory.map((p) => p.purchasePrice)).toEqual(['30', '36']);

    const renamed = await repo.ingredients.update(flour.id, { name: 'Борошно в/г' });
    expect(renamed.after.priceHistory).toHaveLength(2); // name change is not a price change

    const cleared = await repo.ingredients.update(flour.id, { densityGPerMl: undefined });
    expect('densityGPerMl' in cleared.after).toBe(false);
  });

  it('ingredient without price has empty history', async () => {
    const x = await repo.ingredients.create({
      name: 'X',
      kind: 'other',
      purchaseQty: '1',
      purchaseUnit: 'pcs',
    });
    expect(x.priceHistory).toEqual([]);
    expect(x.wastePct).toBe(0);
  });

  it('creates from the library in the chosen language, without price', async () => {
    const egg = await repo.ingredients.createFromLibrary('egg', 'uk');
    expect(egg).toMatchObject({
      name: 'Яйце',
      purchaseUnit: 'pcs',
      gramsPerPiece: '50',
      seedKey: 'egg',
    });
    expect(egg.purchasePrice).toBeUndefined();
    await expect(repo.ingredients.createFromLibrary('nope', 'en')).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );
  });

  it('remove + restore (undo) and usage', async () => {
    const sugar = await repo.ingredients.create({
      name: 'Sugar',
      kind: 'food',
      purchaseQty: '1',
      purchaseUnit: 'kg',
      purchasePrice: '1.5',
    });
    await repo.recipes.create(
      baseRecipe('Cake', [{ id: 'a', kind: 'ingredient', refId: sugar.id, qty: '100', unit: 'g' }]),
    );
    expect((await repo.ingredients.usage(sugar.id)).map((r) => r.name)).toEqual(['Cake']);

    const removed = await repo.ingredients.remove(sugar.id);
    expect(await repo.ingredients.get(sugar.id)).toBeUndefined();
    await repo.ingredients.restore(removed!);
    expect(await repo.ingredients.get(sugar.id)).toEqual(sugar);
    expect(await repo.ingredients.remove('missing')).toBeUndefined();
  });

  it('update of a missing ingredient fails clearly', async () => {
    await expect(repo.ingredients.update('missing', { name: 'x' })).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );
  });
});

describe('recipes', () => {
  it('creates a product from a template with library ingredients and no prices', async () => {
    const settings = (await repo.settings.get())!;
    const cake = await repo.recipes.createFromTemplate('cake', 'uk', settings);
    expect(cake.name).toBe('Шоколадний торт');
    expect(cake.hiddenTimePct).toBe(15);
    expect(cake.lines).toHaveLength(7);
    expect(cake.packaging).toHaveLength(1);

    const ingredients = await repo.ingredients.list();
    expect(ingredients).toHaveLength(8);
    expect(ingredients.every((i) => i.purchasePrice === undefined)).toBe(true);

    // A second template reuses existing ingredients (flour, sugar, butter, eggs…).
    await repo.recipes.createFromTemplate('cookies', 'uk', settings);
    expect((await repo.ingredients.list()).length).toBe(8 + 3); // chocolate chips, soda, bag

    // Without prices the result is incomplete but still computed.
    const ctx = await loadCalcContext(db);
    const r = analyzeRecipe(cake.id, ctx);
    expect(r.ok && r.complete).toBe(false);
    expect(r.ok && r.issues.length).toBe(8);
    await expect(repo.recipes.createFromTemplate('nope', 'en', settings)).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );
  });

  it('rejects sub-recipe cycles on create and update', async () => {
    const a = await repo.recipes.create(baseRecipe('A'));
    const b = await repo.recipes.create(
      baseRecipe('B', [{ id: 'x', kind: 'subrecipe', refId: a.id, qty: '1', unit: 'pcs' }]),
    );
    await expect(
      repo.recipes.update(a.id, {
        lines: [{ id: 'y', kind: 'subrecipe', refId: b.id, qty: '1', unit: 'pcs' }],
      }),
    ).rejects.toBeInstanceOf(CycleError);
    // Data unchanged after the failed transaction.
    expect((await repo.recipes.get(a.id))?.lines).toEqual([]);
  });

  it('duplicate copies lines with new ids and the photo', async () => {
    const src = await repo.recipes.create(
      baseRecipe('Pie', [{ id: 'c', kind: 'custom', label: 'Decor', cost: '2' }]),
    );
    await db.photos.put({ id: src.id, blob: new Blob(['x'], { type: 'image/jpeg' }) });
    const copy = await repo.recipes.duplicate(src.id, 'Pie (copy)');
    expect(copy.id).not.toBe(src.id);
    expect(copy.lines[0]?.id).not.toBe('c');
    expect(copy.lines[0]).toMatchObject({ kind: 'custom', label: 'Decor', cost: '2' });
    expect(await db.photos.get(copy.id)).toBeDefined();
    await expect(repo.recipes.duplicate('missing', 'x')).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );
  });

  it('remove + restore brings back the photo; list is newest first', async () => {
    const first = await repo.recipes.create(baseRecipe('First'));
    await new Promise((r) => setTimeout(r, 5));
    const second = await repo.recipes.create(baseRecipe('Second'));
    expect((await repo.recipes.list()).map((r) => r.id)).toEqual([second.id, first.id]);
    expect(await repo.recipes.count()).toBe(2);

    await db.photos.put({ id: first.id, blob: new Blob(['x']) });
    const removed = await repo.recipes.remove(first.id);
    expect(await repo.recipes.get(first.id)).toBeUndefined();
    await repo.recipes.restore(removed!);
    expect(await repo.recipes.get(first.id)).toBeDefined();
    expect(await db.photos.get(first.id)).toBeDefined();
    expect(await repo.recipes.remove('missing')).toBeUndefined();
  });

  it('update can clear an optional value', async () => {
    const r = await repo.recipes.create({ ...baseRecipe('X'), currentPrice: '10' });
    const updated = await repo.recipes.update(r.id, { currentPrice: undefined, name: 'Y' });
    expect(updated.currentPrice).toBeUndefined();
    expect(updated.name).toBe('Y');
    await expect(repo.recipes.update('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError);
  });
});

describe('channels & settings', () => {
  it('custom channels, update, and removal detaches products', async () => {
    const ch = await repo.channels.create({ name: 'Fair', feePct: 5, feeFixed: '0' });
    const updated = await repo.channels.update(ch.id, { feePct: 7 });
    expect(updated.feePct).toBe(7);
    const p = await repo.recipes.create({ ...baseRecipe('P'), channelId: ch.id });
    await repo.channels.remove(ch.id);
    expect((await repo.recipes.get(p.id))?.channelId).toBeUndefined();
    expect((await repo.channels.list()).map((c) => c.presetKey ?? c.name)).toEqual([
      'direct',
      'marketplace',
      'delivery',
    ]);
    await expect(repo.channels.update('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError);
  });

  it('settings update merges and stamps time', async () => {
    const s = await repo.settings.update({ hourlyRate: '200', targetMarginPct: 35 });
    expect(s).toMatchObject({ hourlyRate: '200', targetMarginPct: 35, currency: 'UAH' });
  });

  it('settings update with undefined clears an optional field (draft after saving)', async () => {
    await repo.settings.update({ draftRecipeId: 'abc', userName: 'Anna' });
    const s = await repo.settings.update({ draftRecipeId: undefined });
    expect(s.draftRecipeId).toBeUndefined();
    expect('draftRecipeId' in s).toBe(false);
    expect((await repo.settings.get())?.draftRecipeId).toBeUndefined();
    expect(s.userName).toBe('Anna');
  });
});

describe('end to end with the engine', () => {
  it('a flour price change changes the margin of three products (TZ M5 preview)', async () => {
    const flour = await repo.ingredients.create({
      name: 'Flour',
      kind: 'food',
      purchaseQty: '1000',
      purchaseUnit: 'g',
      purchasePrice: '2',
    });
    for (const [name, grams] of [
      ['Bread', '500'],
      ['Cookies', '200'],
      ['Pie', '300'],
    ] as const) {
      await repo.recipes.create({
        ...baseRecipe(name, [
          { id: 'f', kind: 'ingredient', refId: flour.id, qty: grams, unit: 'g' },
        ]),
        currentPrice: '5',
      });
    }
    const before = await repo.ingredients.list();
    await repo.ingredients.update(flour.id, { purchasePrice: '4' });
    const after = await repo.ingredients.list();
    const ctx = await loadCalcContext(db);
    const rows = computeImpact(
      before.map(toIngredient),
      after.map(toIngredient),
      (await repo.recipes.list()).map(toRecipe),
      { channels: ctx.channels, settings: ctx.settings },
    );
    expect(rows).toHaveLength(3);
    expect(
      rows.every(
        (r) => r.newMargin !== null && r.oldMargin !== null && r.newMargin.lt(r.oldMargin),
      ),
    ).toBe(true);
    expect(dec(rows[0]!.newUnitCost.toString()).gt(rows[0]!.oldUnitCost)).toBe(true);
  });
});
