// @vitest-environment node
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, type AssaylaDB } from './db';
import { clearPriceAlerts, markImpact, updateIngredientsWithImpact } from './impact';
import { initDatabase, repositories } from './repositories';
import type { RecipeRecord } from './schema';

let db: AssaylaDB;
let n = 0;

beforeEach(async () => {
  n += 1;
  db = createDatabase(`impact-test-${Date.now()}-${n}`);
  await initDatabase(db, 'en-US');
});

afterEach(async () => {
  db.close();
  await db.delete();
});

async function seed() {
  const repo = repositories(db);
  const flour = await repo.ingredients.create({
    name: 'Flour',
    kind: 'food',
    purchaseQty: '1000',
    purchaseUnit: 'g',
    purchasePrice: '2',
  });
  const sugar = await repo.ingredients.create({
    name: 'Sugar',
    kind: 'food',
    purchaseQty: '1000',
    purchaseUnit: 'g',
    purchasePrice: '1',
  });
  const product = (
    name: string,
    grams: string,
    refId: string,
  ): Omit<RecipeRecord, 'id' | 'createdAt' | 'updatedAt'> => ({
    name,
    kind: 'food',
    yieldQty: '1',
    yieldUnit: 'pcs',
    lines: [{ id: 'l', kind: 'ingredient', refId, qty: grams, unit: 'g' }],
    packaging: [],
    activeMinutes: '0',
    hiddenTimePct: 0,
    utilitiesPerBatch: '0',
    overheadPct: 0,
    currentPrice: '5',
  });
  const bread = await repo.recipes.create(product('Bread', '500', flour.id));
  const cookies = await repo.recipes.create(product('Cookies', '200', flour.id));
  const pie = await repo.recipes.create(product('Pie', '300', flour.id));
  const candy = await repo.recipes.create(product('Candy', '100', sugar.id));
  return { flour, sugar, bread, cookies, pie, candy };
}

describe('price change impact (TZ M5)', () => {
  it('changing the flour price changes the margin of three products and marks them', async () => {
    const { flour, bread, candy } = await seed();
    const rows = await updateIngredientsWithImpact(db, [
      { id: flour.id, patch: { purchasePrice: '4' } },
    ]);
    expect(rows.map((r) => r.recipeId).sort()).toHaveLength(3);
    for (const r of rows) expect(r.newMargin!.lt(r.oldMargin!)).toBe(true);

    const marked = (await db.recipes.toArray()).filter((r) => r.priceAlert);
    expect(marked).toHaveLength(3);
    expect((await db.recipes.get(bread.id))?.priceAlert?.unitCostBefore).toBe('1');
    expect((await db.recipes.get(candy.id))?.priceAlert).toBeUndefined();
    // Marking doesn't touch updatedAt (home order stays).
    expect((await db.recipes.get(bread.id))?.updatedAt).toBe(bread.updatedAt);
    // Price history grew.
    expect((await db.ingredients.get(flour.id))?.priceHistory).toHaveLength(2);
  });

  it('keeps the cost from before the first unseen change; clearing removes the mark', async () => {
    const { flour, bread } = await seed();
    await updateIngredientsWithImpact(db, [{ id: flour.id, patch: { purchasePrice: '4' } }]);
    await updateIngredientsWithImpact(db, [{ id: flour.id, patch: { purchasePrice: '6' } }]);
    expect((await db.recipes.get(bread.id))?.priceAlert?.unitCostBefore).toBe('1');

    await clearPriceAlerts(db, [bread.id]);
    const after = await db.recipes.get(bread.id);
    expect(after?.priceAlert).toBeUndefined();
    expect('priceAlert' in (after ?? {})).toBe(false);
  });

  it('a change that does not move any cost marks nothing', async () => {
    const { flour } = await seed();
    const rows = await updateIngredientsWithImpact(db, [
      { id: flour.id, patch: { name: 'Wheat flour' } },
    ]);
    expect(rows).toEqual([]);
    expect((await db.recipes.toArray()).some((r) => r.priceAlert)).toBe(false);
  });

  it('markImpact compares with any earlier snapshot (sequential update mode)', async () => {
    const { flour, sugar } = await seed();
    const before = await db.ingredients.toArray();
    const repo = repositories(db);
    await repo.ingredients.update(flour.id, { purchasePrice: '3' });
    await repo.ingredients.update(sugar.id, { purchasePrice: '2' });
    const rows = await markImpact(db, before);
    expect(rows).toHaveLength(4);
  });
});
