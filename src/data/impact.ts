import { computeImpact, type ImpactRow } from '../domain';
import { loadCalcContext } from './calc-context';
import type { AssaylaDB } from './db';
import { toIngredient } from './mappers';
import { ingredientsRepo, type IngredientPatch } from './repositories';
import type { IngredientRecord } from './schema';

/**
 * Price-change impact (TZ §7 feature 2). Compares the cost of every product with the ingredient
 * list as it was (`before`) and as it is now, and puts a "prices changed" mark on the products
 * whose cost moved. The mark keeps the cost from before the first unseen change.
 */
export async function markImpact(
  db: AssaylaDB,
  before: readonly IngredientRecord[],
): Promise<ImpactRow[]> {
  return db.transaction('rw', [db.settings, db.ingredients, db.recipes, db.channels], async () => {
    const ctx = await loadCalcContext(db);
    const rows = computeImpact(
      before.map(toIngredient),
      [...ctx.ingredients.values()],
      [...ctx.recipes.values()],
      { channels: ctx.channels, settings: ctx.settings },
    );
    const now = new Date().toISOString();
    for (const row of rows) {
      const record = await db.recipes.get(row.recipeId);
      if (!record || record.priceAlert) continue;
      // Direct update: a mark must not reorder products by `updatedAt`.
      await db.recipes.update(row.recipeId, {
        priceAlert: { since: now, unitCostBefore: row.oldUnitCost.toString() },
      });
    }
    return rows;
  });
}

/** Applies price changes to one or more ingredients and returns their impact, atomically. */
export async function updateIngredientsWithImpact(
  db: AssaylaDB,
  changes: readonly { id: string; patch: IngredientPatch }[],
): Promise<ImpactRow[]> {
  return db.transaction('rw', [db.settings, db.ingredients, db.recipes, db.channels], async () => {
    const before = await db.ingredients.toArray();
    const repo = ingredientsRepo(db);
    for (const c of changes) await repo.update(c.id, c.patch);
    return markImpact(db, before);
  });
}

/** The person has seen the change (opened the impact sheet or dismissed the banner). */
export async function clearPriceAlerts(db: AssaylaDB, recipeIds: readonly string[]): Promise<void> {
  await db.transaction('rw', db.recipes, async () => {
    for (const id of recipeIds) await db.recipes.update(id, { priceAlert: undefined });
  });
}
