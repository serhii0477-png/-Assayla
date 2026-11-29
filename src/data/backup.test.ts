// @vitest-environment node
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyBackup, backupFileName, exportBackup, parseBackup, serializeBackup } from './backup';
import { createDatabase, type AssaylaDB } from './db';
import { initDatabase, repositories } from './repositories';

let db: AssaylaDB;
let n = 0;

beforeEach(async () => {
  n += 1;
  db = createDatabase(`backup-test-${Date.now()}-${n}`);
  await initDatabase(db, 'en-US');
});

afterEach(async () => {
  db.close();
  await db.delete();
});

async function seedSomeData() {
  const repo = repositories(db);
  const settings = (await repo.settings.get())!;
  const cake = await repo.recipes.createFromTemplate('cake', 'en', settings);
  const [first] = await repo.ingredients.list();
  await repo.ingredients.update(first!.id, { purchasePrice: '2.50' });
  await db.photos.put({
    id: cake.id,
    blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
  });
  return cake;
}

describe('backup', () => {
  it('round-trips everything through one JSON file, including photos', async () => {
    const cake = await seedSomeData();
    const json = serializeBackup(await exportBackup(db, new Date('2026-11-29T10:00:00Z')));

    const parsed = parseBackup(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.summary).toEqual({ ingredients: 8, recipes: 1, channels: 3 });
    expect(parsed.backup.schemaVersion).toBe(1);
    expect(parsed.backup.exportedAt).toBe('2026-11-29T10:00:00.000Z');

    // Import into a different, empty database.
    const other = createDatabase(`backup-target-${Date.now()}-${n}`);
    await initDatabase(other, 'uk-UA');
    await applyBackup(other, parsed.backup);
    expect(await other.recipes.count()).toBe(1);
    expect(await other.ingredients.count()).toBe(8);
    expect((await other.settings.get('app'))?.currency).toBe('USD');
    const photo = await other.photos.get(cake.id);
    expect(photo?.blob.type).toBe('image/png');
    expect(new Uint8Array(await photo!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    // The data that was there before the import is kept in a snapshot.
    const [snap] = await other.snapshots.toArray();
    expect(snap?.reason).toBe('import');
    expect((snap?.data.settings as { currency: string }[])[0]?.currency).toBe('UAH');
    other.close();
    await other.delete();
  });

  it.each([
    ['not JSON', 'invalid_json'],
    ['', 'invalid_json'],
    ['null', 'invalid_format'],
    ['[]', 'invalid_format'],
    ['{"schemaVersion":1}', 'invalid_format'],
    ['{"schemaVersion":999,"settings":{}}', 'newer_version'],
  ])('rejects a broken file %j without throwing (%s)', (text, code) => {
    const r = parseBackup(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe(code);
  });

  it('rejects tampered values (non-decimal money, waste > 90%)', async () => {
    await seedSomeData();
    const backup = await exportBackup(db);
    const bad = structuredClone(backup);
    bad.ingredients[0]!.purchasePrice = '1e9';
    bad.ingredients[1]!.wastePct = 95;
    const r = parseBackup(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok && r.error.code === 'invalid_format') {
      expect(r.error.issues.join(' ')).toMatch(/ingredients\.0\.purchasePrice/);
      expect(r.error.issues.join(' ')).toMatch(/ingredients\.1\.wastePct/);
    }
  });

  it('a rejected file changes nothing', async () => {
    await seedSomeData();
    const before = await db.recipes.count();
    const r = parseBackup('{"broken":');
    expect(r.ok).toBe(false);
    expect(await db.recipes.count()).toBe(before);
  });

  it('export needs settings; file name has the date', async () => {
    await db.settings.clear();
    await expect(exportBackup(db)).rejects.toThrow(/settings/);
    expect(backupFileName(new Date('2026-11-29T23:00:00Z'))).toBe('assayla-backup-2026-11-29.json');
  });
});
