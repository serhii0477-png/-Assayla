import { nanoid } from 'nanoid';
import type { Language } from '../config';
import { findCycle, type Unit } from '../domain';
import type { AssaylaDB } from './db';
import { CHANNEL_PRESETS, defaultSettings, presetChannels } from './defaults';
import { libraryItem } from './library';
import { compact, toRecipe } from './mappers';
import type {
  LookRecord,
  ChannelRecord,
  IngredientRecord,
  PhotoRecord,
  RecipeLineRecord,
  RecipeRecord,
  SettingsRecord,
} from './schema';
import { getTemplate } from './templates';

const now = () => new Date().toISOString();
export const newId = () => nanoid(12);

export class CycleError extends Error {
  constructor(readonly path: string[]) {
    super(`Sub-recipe cycle: ${path.join(' → ')}`);
    this.name = 'CycleError';
  }
}

export class RecordNotFoundError extends Error {
  constructor(what: string, id: string) {
    super(`${what} ${id} not found`);
    this.name = 'RecordNotFoundError';
  }
}

/**
 * First-run setup: settings for the device locale + channel presets. Idempotent.
 * `language` (from all device language preferences) wins over the one guessed from `locale`.
 */
export async function initDatabase(
  db: AssaylaDB,
  locale: string,
  language?: Language,
): Promise<SettingsRecord> {
  return db.transaction('rw', db.settings, db.channels, async () => {
    let settings = await db.settings.get('app');
    if (!settings) {
      settings = defaultSettings(locale);
      if (language) settings.language = language;
      await db.settings.add(settings);
    }
    if ((await db.channels.count()) === 0) await db.channels.bulkAdd(presetChannels());
    return settings;
  });
}

// ─── Settings ────────────────────────────────────────────────────────────────

export function settingsRepo(db: AssaylaDB) {
  return {
    async get(): Promise<SettingsRecord | undefined> {
      return db.settings.get('app');
    },
    async update(
      patch: Partial<Omit<SettingsRecord, 'id' | 'updatedAt'>>,
    ): Promise<SettingsRecord> {
      return db.transaction('rw', db.settings, async () => {
        const current = await db.settings.get('app');
        if (!current) throw new RecordNotFoundError('settings', 'app');
        const next: SettingsRecord = { ...current, ...compact(patch), updatedAt: now() };
        // `undefined` in the patch clears an optional field (e.g. draftRecipeId after saving).
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined) delete (next as Record<string, unknown>)[k];
        }
        await db.settings.put(next);
        return next;
      });
    },
  };
}

// ─── Ingredients ─────────────────────────────────────────────────────────────

export type NewIngredient = Omit<
  IngredientRecord,
  'id' | 'createdAt' | 'updatedAt' | 'priceHistory' | 'wastePct'
> &
  Partial<Pick<IngredientRecord, 'wastePct'>>;

export type IngredientPatch = Partial<Omit<IngredientRecord, 'id' | 'createdAt' | 'priceHistory'>>;

function priceChanged(a: IngredientRecord, b: IngredientRecord): boolean {
  return (
    a.purchasePrice !== b.purchasePrice ||
    a.purchaseQty !== b.purchaseQty ||
    a.purchaseUnit !== b.purchaseUnit
  );
}

export function ingredientsRepo(db: AssaylaDB) {
  return {
    async list(): Promise<IngredientRecord[]> {
      return db.ingredients.toArray();
    },
    async get(id: string): Promise<IngredientRecord | undefined> {
      return db.ingredients.get(id);
    },
    async create(input: NewIngredient): Promise<IngredientRecord> {
      const t = now();
      const record: IngredientRecord = compact({
        wastePct: 0,
        ...input,
        id: newId(),
        priceHistory:
          input.purchasePrice === undefined
            ? []
            : [
                {
                  date: t,
                  purchasePrice: input.purchasePrice,
                  purchaseQty: input.purchaseQty,
                  purchaseUnit: input.purchaseUnit,
                },
              ],
        createdAt: t,
        updatedAt: t,
      });
      await db.ingredients.add(record);
      return record;
    },
    /** Creates an ingredient from the library (no price) in the given language. */
    async createFromLibrary(seedKey: string, lang: Language): Promise<IngredientRecord> {
      const item = libraryItem(seedKey);
      if (!item) throw new RecordNotFoundError('library item', seedKey);
      return this.create({
        name: item.names[lang],
        kind: item.category,
        purchaseQty: item.pack.qty,
        purchaseUnit: item.pack.unit,
        densityGPerMl: item.densityGPerMl,
        gramsPerPiece: item.gramsPerPiece,
        seedKey,
      });
    },
    /**
     * Updates an ingredient. Every change of price (or package) appends to `priceHistory` (TZ §4).
     * Returns the record before and after, so the caller can run `computeImpact`.
     */
    async update(
      id: string,
      patch: IngredientPatch,
    ): Promise<{ before: IngredientRecord; after: IngredientRecord }> {
      return db.transaction('rw', db.ingredients, async () => {
        const before = await db.ingredients.get(id);
        if (!before) throw new RecordNotFoundError('ingredient', id);
        const t = now();
        const merged = { ...before, ...patch };
        // Allow clearing optional values by passing `undefined` explicitly.
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined) delete (merged as Record<string, unknown>)[k];
        }
        const after: IngredientRecord = { ...merged, updatedAt: t };
        if (priceChanged(before, after) && after.purchasePrice !== undefined) {
          after.priceHistory = [
            ...before.priceHistory,
            compact({
              date: t,
              purchasePrice: after.purchasePrice,
              purchaseQty: after.purchaseQty,
              purchaseUnit: after.purchaseUnit,
            }),
          ];
        }
        await db.ingredients.put(after);
        return { before, after };
      });
    },
    /** Recipes that use the ingredient (directly, in lines or packaging). */
    async usage(id: string): Promise<RecipeRecord[]> {
      const recipes = await db.recipes.toArray();
      return recipes.filter((r) =>
        [...r.lines, ...r.packaging].some((l) => l.kind === 'ingredient' && l.refId === id),
      );
    },
    /** Deletes and returns the record so the UI can offer "Undo" for 5 seconds. */
    async remove(id: string): Promise<IngredientRecord | undefined> {
      return db.transaction('rw', db.ingredients, async () => {
        const record = await db.ingredients.get(id);
        if (record) await db.ingredients.delete(id);
        return record;
      });
    },
    async restore(record: IngredientRecord): Promise<void> {
      await db.ingredients.put(record);
    },
  };
}

// ─── Recipes ─────────────────────────────────────────────────────────────────

export type NewRecipe = Omit<RecipeRecord, 'id' | 'createdAt' | 'updatedAt'>;
export type RecipePatch = Partial<Omit<RecipeRecord, 'id' | 'createdAt'>>;

export function recipesRepo(db: AssaylaDB) {
  async function assertNoCycle(record: RecipeRecord): Promise<void> {
    const subs = record.lines.filter((l) => l.kind === 'subrecipe');
    if (subs.length === 0) return;
    const all = await db.recipes.toArray();
    const map = new Map(all.map((r) => [r.id, toRecipe(r)]));
    map.set(record.id, toRecipe(record));
    for (const line of subs) {
      const cycle = findCycle(record.id, line.refId, map);
      if (cycle) throw new CycleError(cycle);
    }
  }

  return {
    async list(): Promise<RecipeRecord[]> {
      return db.recipes.orderBy('updatedAt').reverse().toArray();
    },
    async count(): Promise<number> {
      return db.recipes.count();
    },
    async get(id: string): Promise<RecipeRecord | undefined> {
      return db.recipes.get(id);
    },
    async create(input: NewRecipe): Promise<RecipeRecord> {
      const t = now();
      const record: RecipeRecord = compact({ ...input, id: newId(), createdAt: t, updatedAt: t });
      await db.transaction('rw', db.recipes, async () => {
        await assertNoCycle(record);
        await db.recipes.add(record);
      });
      return record;
    },
    async update(id: string, patch: RecipePatch): Promise<RecipeRecord> {
      return db.transaction('rw', db.recipes, async () => {
        const before = await db.recipes.get(id);
        if (!before) throw new RecordNotFoundError('recipe', id);
        const merged = { ...before, ...patch };
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined) delete (merged as Record<string, unknown>)[k];
        }
        const after: RecipeRecord = { ...merged, updatedAt: now() };
        await assertNoCycle(after);
        await db.recipes.put(after);
        return after;
      });
    },
    /** Copy with new ids for the recipe and its lines (TZ §6: "duplicate"). */
    async duplicate(id: string, name: string): Promise<RecipeRecord> {
      return db.transaction('rw', db.recipes, db.photos, async () => {
        const src = await db.recipes.get(id);
        if (!src) throw new RecordNotFoundError('recipe', id);
        const t = now();
        const copy: RecipeRecord = {
          ...src,
          id: newId(),
          name,
          lines: src.lines.map((l) => ({ ...l, id: newId() })),
          packaging: src.packaging.map((l) => ({ ...l, id: newId() })),
          createdAt: t,
          updatedAt: t,
        };
        await db.recipes.add(copy);
        const photo = await db.photos.get(id);
        if (photo) await db.photos.put({ id: copy.id, blob: photo.blob });
        return copy;
      });
    },
    /** Deletes with its photo; returns both for "Undo". */
    async remove(id: string): Promise<{ recipe: RecipeRecord; photo?: PhotoRecord } | undefined> {
      return db.transaction('rw', db.recipes, db.photos, async () => {
        const recipe = await db.recipes.get(id);
        if (!recipe) return undefined;
        const photo = await db.photos.get(id);
        await db.recipes.delete(id);
        await db.photos.delete(id);
        return photo ? { recipe, photo } : { recipe };
      });
    },
    /**
     * Deletes the product AND the ingredients only it uses (with their prices), so making it again
     * starts from scratch. Ingredients other products use are kept. Returns everything for "Undo".
     */
    async removeWithIngredients(
      id: string,
    ): Promise<
      { recipe: RecipeRecord; photo?: PhotoRecord; ingredients: IngredientRecord[] } | undefined
    > {
      return db.transaction('rw', db.recipes, db.photos, db.ingredients, async () => {
        const recipe = await db.recipes.get(id);
        if (!recipe) return undefined;
        const refs = (r: RecipeRecord) =>
          [...r.lines, ...r.packaging].flatMap((l) => (l.kind === 'ingredient' ? [l.refId] : []));
        const others = (await db.recipes.toArray()).filter((r) => r.id !== id);
        const usedElsewhere = new Set(others.flatMap(refs));
        const own = [...new Set(refs(recipe))].filter((i) => !usedElsewhere.has(i));
        const ingredients = (await db.ingredients.bulkGet(own)).filter(
          (i): i is IngredientRecord => !!i,
        );
        const photo = await db.photos.get(id);
        await db.recipes.delete(id);
        await db.photos.delete(id);
        await db.ingredients.bulkDelete(own);
        return photo ? { recipe, photo, ingredients } : { recipe, ingredients };
      });
    },
    async restore(removed: {
      recipe: RecipeRecord;
      photo?: PhotoRecord;
      ingredients?: IngredientRecord[];
    }): Promise<void> {
      await db.transaction('rw', db.recipes, db.photos, db.ingredients, async () => {
        if (removed.ingredients?.length) await db.ingredients.bulkPut(removed.ingredients);
        await db.recipes.put(removed.recipe);
        if (removed.photo) await db.photos.put(removed.photo);
      });
    },
    /**
     * Adds library ingredients to a product (the "Suggest ingredients" sheet): reuses the person's
     * ingredient with the same library key, creates missing ones WITHOUT prices. One transaction.
     */
    async addLibraryLines(
      recipeId: string,
      target: 'lines' | 'packaging',
      items: readonly { seedKey: string; qty: string; unit: Unit }[],
      lang: Language,
    ): Promise<RecipeRecord> {
      const ingredients = ingredientsRepo(db);
      return db.transaction('rw', db.recipes, db.ingredients, async () => {
        const recipe = await db.recipes.get(recipeId);
        if (!recipe) throw new RecordNotFoundError('recipe', recipeId);
        const existing = await db.ingredients.toArray();
        const bySeed = new Map(existing.filter((i) => i.seedKey).map((i) => [i.seedKey, i.id]));
        const added: RecipeLineRecord[] = [];
        for (const item of items) {
          let refId = bySeed.get(item.seedKey);
          if (!refId) {
            refId = (await ingredients.createFromLibrary(item.seedKey, lang)).id;
            bySeed.set(item.seedKey, refId);
          }
          added.push({ id: newId(), kind: 'ingredient', refId, qty: item.qty, unit: item.unit });
        }
        const next: RecipeRecord =
          target === 'lines'
            ? { ...recipe, lines: [...recipe.lines, ...added], updatedAt: now() }
            : {
                ...recipe,
                packaging: [...recipe.packaging, ...(added as RecipeRecord['packaging'])],
                updatedAt: now(),
              };
        await db.recipes.put(next);
        return next;
      });
    },
    /**
     * Creates a product from a template: reuses the user's ingredients with the same library key,
     * creates missing ones from the library WITHOUT prices. One transaction — all or nothing.
     */
    async createFromTemplate(
      templateKey: string,
      lang: Language,
      settings: Pick<SettingsRecord, 'defaultHiddenTimePct' | 'defaultUtilitiesPerBatch'>,
      /** The person's own name / picture for this tile ("What do you make?"). */
      overrides: { name?: string | undefined; look?: LookRecord | undefined } = {},
    ): Promise<RecipeRecord> {
      const template = getTemplate(templateKey);
      if (!template) throw new RecordNotFoundError('template', templateKey);
      const ingredients = ingredientsRepo(db);
      return db.transaction('rw', db.recipes, db.ingredients, async () => {
        const existing = await db.ingredients.toArray();
        const bySeed = new Map(existing.filter((i) => i.seedKey).map((i) => [i.seedKey, i.id]));
        const resolve = async (seedKey: string): Promise<string> => {
          const found = bySeed.get(seedKey);
          if (found) return found;
          const created = await ingredients.createFromLibrary(seedKey, lang);
          bySeed.set(seedKey, created.id);
          return created.id;
        };
        const toLine = async (l: { seedKey: string; qty: string; unit: Unit }) =>
          ({
            id: newId(),
            kind: 'ingredient',
            refId: await resolve(l.seedKey),
            qty: l.qty,
            unit: l.unit,
          }) satisfies RecipeLineRecord;

        const lines: RecipeLineRecord[] = [];
        for (const l of template.lines) lines.push(await toLine(l));
        const packaging: RecipeLineRecord[] = [];
        for (const l of template.packaging) packaging.push(await toLine(l));

        const t = now();
        const record: RecipeRecord = {
          id: newId(),
          name: overrides.name?.trim() || template.names[lang],
          kind: template.kind,
          yieldQty: template.yieldQty,
          yieldUnit: template.yieldUnit,
          lines,
          packaging: packaging as RecipeRecord['packaging'],
          activeMinutes: template.activeMinutes,
          hiddenTimePct: settings.defaultHiddenTimePct,
          utilitiesPerBatch: settings.defaultUtilitiesPerBatch,
          overheadPct: 0,
          templateKey,
          ...(overrides.look ? { look: overrides.look } : {}),
          createdAt: t,
          updatedAt: t,
        };
        await db.recipes.add(record);
        return record;
      });
    },
  };
}

// ─── Channels ────────────────────────────────────────────────────────────────

export function channelsRepo(db: AssaylaDB) {
  return {
    async list(): Promise<ChannelRecord[]> {
      const all = await db.channels.toArray();
      const order = (c: ChannelRecord) =>
        c.presetKey ? CHANNEL_PRESETS.indexOf(c.presetKey) : CHANNEL_PRESETS.length;
      return all.sort((a, b) => order(a) - order(b) || a.createdAt.localeCompare(b.createdAt));
    },
    async create(
      input: Pick<ChannelRecord, 'name' | 'feePct' | 'feeFixed'>,
    ): Promise<ChannelRecord> {
      const t = now();
      const record: ChannelRecord = { ...input, id: newId(), createdAt: t, updatedAt: t };
      await db.channels.add(record);
      return record;
    },
    async update(
      id: string,
      patch: Partial<Pick<ChannelRecord, 'name' | 'feePct' | 'feeFixed'>>,
    ): Promise<ChannelRecord> {
      return db.transaction('rw', db.channels, async () => {
        const current = await db.channels.get(id);
        if (!current) throw new RecordNotFoundError('channel', id);
        const next = { ...current, ...compact(patch), updatedAt: now() };
        await db.channels.put(next);
        return next;
      });
    },
    async remove(id: string): Promise<void> {
      await db.transaction('rw', db.channels, db.recipes, async () => {
        await db.channels.delete(id);
        // Products that used it fall back to "no channel".
        await db.recipes
          .filter((r) => r.channelId === id)
          .modify((r) => {
            delete r.channelId;
          });
      });
    },
  };
}

export function repositories(db: AssaylaDB) {
  return {
    settings: settingsRepo(db),
    ingredients: ingredientsRepo(db),
    recipes: recipesRepo(db),
    channels: channelsRepo(db),
  };
}
