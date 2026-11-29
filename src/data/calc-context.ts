import type { CalcContext } from '../domain';
import type { AssaylaDB } from './db';
import { toCalcSettings, toChannel, toIngredient, toRecipe } from './mappers';

/** Reads everything the engine needs. Results are never stored — always computed from this. */
export async function loadCalcContext(db: AssaylaDB): Promise<CalcContext> {
  return db.transaction('r', [db.settings, db.ingredients, db.recipes, db.channels], async () => {
    const settings = await db.settings.get('app');
    if (!settings) throw new Error('Settings missing: call initDatabase first');
    const [ingredients, recipes, channels] = await Promise.all([
      db.ingredients.toArray(),
      db.recipes.toArray(),
      db.channels.toArray(),
    ]);
    return {
      settings: toCalcSettings(settings),
      ingredients: new Map(ingredients.map((r) => [r.id, toIngredient(r)])),
      recipes: new Map(recipes.map((r) => [r.id, toRecipe(r)])),
      channels: new Map(channels.map((r) => [r.id, toChannel(r)])),
    };
  });
}
