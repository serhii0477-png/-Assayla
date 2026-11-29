import { computeCost, type CalcContext } from './cost';
import { ZERO, sum, type Dec } from './decimal';
import type { Ingredient } from './types';

/**
 * The ingredient as it was priced at `date`: the latest price-history point on or before it.
 * If every point is later (the ingredient was priced after `date`), its first price is used, so
 * newly added ingredients don't look like a price change.
 */
export function ingredientAsOf(ing: Ingredient, date: string): Ingredient {
  const history = [...ing.priceHistory].sort((a, b) => a.date.localeCompare(b.date));
  const first = history[0];
  if (!first) return ing;
  const point = history.filter((p) => p.date <= date).at(-1) ?? first;
  return {
    ...ing,
    purchasePrice: point.purchasePrice,
    purchaseQty: point.purchaseQty ?? ing.purchaseQty,
    purchaseUnit: point.purchaseUnit ?? ing.purchaseUnit,
  };
}

export interface CostChange {
  recipeId: string;
  before: Dec;
  after: Dec;
  /** (after − before) / before */
  change: Dec;
}

export interface CostTrend {
  products: CostChange[];
  /** Mean of the per-product changes (each product counts once). */
  average: Dec;
  /** Product whose cost moved the most (by absolute change). */
  top?: CostChange | undefined;
}

/**
 * How the unit cost of each product changed since `since` because of ingredient prices
 * ("За 30 днів собівартість зросла на 7%"). Products whose cost can't be computed at both dates,
 * or is zero, are left out. Labour and other settings are the same at both dates on purpose:
 * only the effect of ingredient prices is shown.
 */
export function costTrend(ctx: CalcContext, since: string): CostTrend {
  const past: CalcContext = {
    ...ctx,
    ingredients: new Map([...ctx.ingredients].map(([id, ing]) => [id, ingredientAsOf(ing, since)])),
  };
  const products: CostChange[] = [];
  for (const id of ctx.recipes.keys()) {
    const now = computeCost(id, ctx);
    const then = computeCost(id, past);
    if (!now.ok || !then.ok || !then.cost.unitCost.gt(0)) continue;
    const before = then.cost.unitCost;
    const after = now.cost.unitCost;
    products.push({ recipeId: id, before, after, change: after.minus(before).div(before) });
  }
  const average = products.length ? sum(products.map((p) => p.change)).div(products.length) : ZERO;
  const top = products.reduce<CostChange | undefined>(
    (best, p) => (!best || p.change.abs().gt(best.change.abs()) ? p : best),
    undefined,
  );
  return { products, average, top };
}
