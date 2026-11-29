import { z } from 'zod';
import { APP_NAME } from '../config';
import { DB_VERSION, takeSnapshot, type AssaylaDB } from './db';
import {
  channelRecordSchema,
  ingredientRecordSchema,
  photoBackupSchema,
  recipeRecordSchema,
  settingsRecordSchema,
} from './schema';

/**
 * Backup = one JSON file `{ schemaVersion, exportedAt, settings, ingredients, recipes, channels }`
 * (TZ §4). Import validates with zod, never throws on bad input, and replaces data only through
 * `applyBackup`, which the UI calls after the user confirms.
 */

export const backupSchema = z.object({
  app: z.literal(APP_NAME).optional(),
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string(),
  settings: settingsRecordSchema,
  ingredients: z.array(ingredientRecordSchema),
  recipes: z.array(recipeRecordSchema),
  channels: z.array(channelRecordSchema),
  photos: z.array(photoBackupSchema).optional(),
});

export type Backup = z.infer<typeof backupSchema>;

export type ParseBackupError =
  | { code: 'invalid_json' }
  | { code: 'invalid_format'; issues: string[] }
  | { code: 'newer_version'; version: number };

export type ParseBackupResult =
  | {
      ok: true;
      backup: Backup;
      summary: { ingredients: number; recipes: number; channels: number };
    }
  | { ok: false; error: ParseBackupError };

async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(binary)}`;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head = '', data = ''] = dataUrl.split(',', 2);
  const type = /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg';
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

export async function exportBackup(db: AssaylaDB, exportedAt = new Date()): Promise<Backup> {
  return db.transaction(
    'r',
    [db.settings, db.ingredients, db.recipes, db.channels, db.photos],
    async () => {
      const settings = await db.settings.get('app');
      if (!settings) throw new Error('Nothing to export: settings are missing');
      const photos = await Promise.all(
        (await db.photos.toArray()).map(async (p) => ({
          id: p.id,
          dataUrl: await blobToDataUrl(p.blob),
        })),
      );
      return {
        app: APP_NAME,
        schemaVersion: DB_VERSION,
        exportedAt: exportedAt.toISOString(),
        settings,
        ingredients: await db.ingredients.toArray(),
        recipes: await db.recipes.toArray(),
        channels: await db.channels.toArray(),
        photos,
      } satisfies Backup;
    },
  );
}

export function backupFileName(date = new Date()): string {
  return `assayla-backup-${date.toISOString().slice(0, 10)}.json`;
}

export function serializeBackup(backup: Backup): string {
  return JSON.stringify(backup, null, 2);
}

/** Validates a backup file. Never throws; a broken file can't break the app (TZ M2). */
export function parseBackup(text: string): ParseBackupResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: { code: 'invalid_json' } };
  }
  const version = (json as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (typeof version === 'number' && version > DB_VERSION) {
    return { ok: false, error: { code: 'newer_version', version } };
  }
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: 'invalid_format',
        issues: parsed.error.issues.slice(0, 10).map((i) => `${i.path.join('.')}: ${i.message}`),
      },
    };
  }
  const backup = parsed.data;
  return {
    ok: true,
    backup,
    summary: {
      ingredients: backup.ingredients.length,
      recipes: backup.recipes.length,
      channels: backup.channels.length,
    },
  };
}

/**
 * Replaces all data with the backup, atomically. Call only after the user confirmed.
 * The current data is snapshotted first, so a wrong import can be undone from the snapshot.
 */
export async function applyBackup(db: AssaylaDB, backup: Backup): Promise<void> {
  const tables = [db.settings, db.ingredients, db.recipes, db.channels, db.photos, db.snapshots];
  await db.transaction('rw', tables, async (tx) => {
    await takeSnapshot(tx, 'import', DB_VERSION);
    await Promise.all([
      db.settings.clear(),
      db.ingredients.clear(),
      db.recipes.clear(),
      db.channels.clear(),
      db.photos.clear(),
    ]);
    await db.settings.put(backup.settings);
    await db.ingredients.bulkPut(backup.ingredients);
    await db.recipes.bulkPut(backup.recipes);
    await db.channels.bulkPut(backup.channels);
    if (backup.photos?.length) {
      await db.photos.bulkPut(
        backup.photos.map((p) => ({ id: p.id, blob: dataUrlToBlob(p.dataUrl) })),
      );
    }
  });
}
