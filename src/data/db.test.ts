// @vitest-environment node
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { analyzeRecipe, roundMoney } from '../domain';
import { loadCalcContext } from './calc-context';
import { createDatabase, MIGRATIONS, type AssaylaDB, type Migration } from './db';
import { initDatabase, repositories } from './repositories';

const opened: AssaylaDB[] = [];
let counter = 0;
function freshName() {
  counter += 1;
  return `test-db-${Date.now()}-${counter}`;
}
function open(name: string, migrations: readonly Migration[] = MIGRATIONS) {
  const db = createDatabase(name, migrations);
  opened.push(db);
  return db;
}

afterEach(async () => {
  for (const db of opened.splice(0)) {
    db.close();
    await db.delete();
  }
});

describe('persistence', () => {
  it('keeps data after the app is closed and opened again', async () => {
    const name = freshName();
    const db1 = open(name);
    await initDatabase(db1, 'uk-UA');
    const repo = repositories(db1);
    const flour = await repo.ingredients.create({
      name: 'Борошно',
      kind: 'food',
      purchaseQty: '1000',
      purchaseUnit: 'g',
      purchasePrice: '2.00',
    });
    await repo.recipes.create({
      name: 'Хліб',
      kind: 'food',
      yieldQty: '1',
      yieldUnit: 'pcs',
      lines: [{ id: 'l1', kind: 'ingredient', refId: flour.id, qty: '500', unit: 'g' }],
      packaging: [],
      activeMinutes: '0',
      hiddenTimePct: 0,
      utilitiesPerBatch: '0',
      overheadPct: 0,
    });
    db1.close();

    const db2 = open(name);
    const repo2 = repositories(db2);
    expect(await repo2.ingredients.list()).toHaveLength(1);
    const [bread] = await repo2.recipes.list();
    expect(bread?.name).toBe('Хліб');
    expect((await repo2.settings.get())?.currency).toBe('UAH');

    // Decimals survive storage exactly and feed the engine.
    const ctx = await loadCalcContext(db2);
    const r = analyzeRecipe(bread?.id ?? '', ctx);
    expect(r.ok && roundMoney(r.cost.unitCost, 'UAH').toString()).toBe('1');
  });

  it('initDatabase is idempotent and creates three channel presets', async () => {
    const db = open(freshName());
    await initDatabase(db, 'en-US');
    await initDatabase(db, 'uk-UA');
    const channels = await repositories(db).channels.list();
    expect(channels.map((c) => c.presetKey)).toEqual(['direct', 'marketplace', 'delivery']);
    expect((await repositories(db).settings.get())?.currency).toBe('USD');
  });

  it('loadCalcContext needs settings', async () => {
    const db = open(freshName());
    await expect(loadCalcContext(db)).rejects.toThrow(/Settings missing/);
  });
});

describe('migrations', () => {
  /** A future v2 that renames `notes` → `description`, used to test the migration machinery. */
  const V2: Migration = {
    version: 2,
    stores: { recipes: 'id, name, updatedAt, kind' },
    upgrade: async (tx) => {
      await tx
        .table('recipes')
        .toCollection()
        .modify((r: Record<string, unknown>) => {
          r.description = r.notes;
          delete r.notes;
        });
    },
  };

  it('upgrades existing data and snapshots it first', async () => {
    const name = freshName();
    const v1 = open(name);
    await initDatabase(v1, 'en-US');
    await repositories(v1).recipes.create({
      name: 'Cake',
      kind: 'food',
      yieldQty: '1',
      yieldUnit: 'pcs',
      lines: [],
      packaging: [],
      activeMinutes: '0',
      hiddenTimePct: 0,
      utilitiesPerBatch: '0',
      overheadPct: 0,
      notes: 'grandma recipe',
    });
    v1.close();

    const v2 = open(name, [...MIGRATIONS, V2]);
    const [cake] = (await v2.table('recipes').toArray()) as Record<string, unknown>[];
    expect(cake?.description).toBe('grandma recipe');
    expect(cake?.notes).toBeUndefined();

    const snapshots = await v2.snapshots.toArray();
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]).toMatchObject({ reason: 'migration', fromVersion: 1 });
    const saved = snapshots[0]?.data.recipes as Record<string, unknown>[];
    expect(saved[0]?.notes).toBe('grandma recipe');
  });

  it('a fresh install runs no data migration and creates no snapshot', async () => {
    const db = open(freshName(), [...MIGRATIONS, V2]);
    await initDatabase(db, 'en-US');
    expect(await db.snapshots.count()).toBe(0);
  });

  it('keeps at most three snapshots', async () => {
    const name = freshName();
    let migrations: Migration[] = [...MIGRATIONS];
    const first = open(name, migrations);
    await initDatabase(first, 'en-US');
    first.close();
    for (let v = 2; v <= 6; v++) {
      migrations = [...migrations, { version: v, stores: {}, upgrade: async () => {} }];
      const db = open(name, migrations);
      await db.open();
      db.close();
    }
    const db = open(name, migrations);
    const snaps = await db.snapshots.toArray();
    expect(snaps.map((s) => s.fromVersion)).toEqual([3, 4, 5]);
  });
});
