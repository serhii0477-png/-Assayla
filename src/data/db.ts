import Dexie, { type EntityTable, type Transaction } from 'dexie';
import type {
  ChannelRecord,
  IngredientRecord,
  PhotoRecord,
  RecipeRecord,
  SettingsRecord,
  SnapshotRecord,
} from './schema';

export type AssaylaDB = Dexie & {
  ingredients: EntityTable<IngredientRecord, 'id'>;
  recipes: EntityTable<RecipeRecord, 'id'>;
  channels: EntityTable<ChannelRecord, 'id'>;
  settings: EntityTable<SettingsRecord, 'id'>;
  photos: EntityTable<PhotoRecord, 'id'>;
  snapshots: EntityTable<SnapshotRecord, 'seq'>;
};

/** Tables holding user data (copied into snapshots before migrations and imports). */
export const DATA_TABLES = ['settings', 'ingredients', 'recipes', 'channels', 'photos'] as const;

export interface Migration {
  version: number;
  /** Dexie store definitions for this version (only changed tables are required). */
  stores: Record<string, string | null>;
  /** Data migration. A snapshot of all data is taken automatically before it runs. */
  upgrade?: (tx: Transaction) => Promise<void>;
}

/**
 * Versioned schema. To change the schema: append a migration with the next version,
 * never edit a released one, and add a test in db.test.ts.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    stores: {
      settings: 'id',
      ingredients: 'id, name, kind, seedKey, updatedAt',
      recipes: 'id, name, updatedAt',
      channels: 'id',
      photos: 'id',
      snapshots: '++seq, createdAt',
    },
  },
];

export const DB_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 1;
export const DB_NAME = 'assayla';
const KEEP_SNAPSHOTS = 3;

/** Copies every data table into `snapshots` (keeps the last few). Runs inside the given transaction. */
export async function takeSnapshot(
  tx: Transaction,
  reason: SnapshotRecord['reason'],
  fromVersion: number,
): Promise<void> {
  const data: Record<string, unknown[]> = {};
  for (const name of DATA_TABLES) {
    data[name] = await tx.table(name).toArray();
  }
  const snapshots = tx.table<SnapshotRecord, number>('snapshots');
  await snapshots.add({ createdAt: new Date().toISOString(), reason, fromVersion, data });
  const all = await snapshots.orderBy('seq').primaryKeys();
  const excess = all.length - KEEP_SNAPSHOTS;
  if (excess > 0) await snapshots.bulkDelete(all.slice(0, excess));
}

export function createDatabase(
  name: string = DB_NAME,
  migrations: readonly Migration[] = MIGRATIONS,
): AssaylaDB {
  const db = new Dexie(name) as AssaylaDB;
  for (const m of migrations) {
    const version = db.version(m.version).stores(m.stores);
    const { upgrade } = m;
    if (upgrade) {
      version.upgrade(async (tx) => {
        // Snapshot BEFORE changing anything (TZ §10). Dexie runs upgraders only for existing
        // databases, so a fresh install creates no snapshot.
        await takeSnapshot(tx, 'migration', m.version - 1);
        await upgrade(tx);
      });
    }
  }
  return db;
}

let instance: AssaylaDB | undefined;

/** App-wide database instance. */
export function getDb(): AssaylaDB {
  instance ??= createDatabase();
  return instance;
}
