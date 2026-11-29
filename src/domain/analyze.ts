import { pct, type Dec } from './decimal';
import {
  computeCost,
  type CalcContext,
  type CalcError,
  type CostBreakdown,
  type Issue,
} from './cost';
import {
  channelFees,
  evaluatePrice,
  recommendPrice,
  type PriceEvaluation,
  type PricingInput,
  type RecommendationResult,
} from './pricing';
import type { Channel, Ingredient, Recipe } from './types';

export interface AnalyzeOptions {
  /** Price to evaluate instead of `recipe.currentPrice` (e.g. the "Your current price" field). */
  customerPrice?: Dec | undefined;
  /** Channel to price for instead of `recipe.channelId` (channel comparison). */
  channelId?: string | null | undefined;
}

export interface RecipeAnalysis {
  ok: true;
  /** False → price is not final; `issues` lists what is missing. */
  complete: boolean;
  issues: Issue[];
  cost: CostBreakdown;
  channel: Channel | undefined;
  pricing: PricingInput;
  recommended: RecommendationResult;
  /** Evaluation at the current price, if there is one. */
  current: PriceEvaluation | undefined;
}

export type AnalyzeResult = RecipeAnalysis | { ok: false; error: CalcError };

/** One entry point for the UI: cost + recommended price + evaluation of the current price. */
export function analyzeRecipe(
  recipeId: string,
  ctx: CalcContext,
  options: AnalyzeOptions = {},
): AnalyzeResult {
  const costResult = computeCost(recipeId, ctx);
  if (!costResult.ok) return costResult;
  const recipe = ctx.recipes.get(recipeId);
  if (!recipe) return { ok: false, error: { code: 'recipe_not_found', recipeId } };

  const channelId = options.channelId === undefined ? recipe.channelId : options.channelId;
  const channel = channelId ? ctx.channels.get(channelId) : undefined;
  const { cost } = costResult;

  const pricing: PricingInput = {
    unitCost: cost.unitCost,
    laborPerUnit: cost.laborPerUnit,
    hoursPerUnit: cost.hoursPerUnit,
    targetMargin: pct(recipe.targetMarginPct ?? ctx.settings.targetMarginPct),
    hourlyRate: cost.hourlyRate,
    ...channelFees(channel),
    settings: ctx.settings,
  };

  const currentPrice = options.customerPrice ?? recipe.currentPrice;
  return {
    ok: true,
    complete: costResult.complete,
    issues: costResult.issues,
    cost,
    channel,
    pricing,
    recommended: recommendPrice(pricing),
    current: currentPrice ? evaluatePrice(currentPrice, pricing) : undefined,
  };
}

export interface ImpactRow {
  recipeId: string;
  oldUnitCost: Dec;
  newUnitCost: Dec;
  /** Margins at `currentPrice`; null when the recipe has no current price. */
  oldMargin: Dec | null;
  newMargin: Dec | null;
  /** Customer price that restores the target margin with the new costs. */
  newRecommendedPrice: Dec | null;
  complete: boolean;
}

function toMap<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((i) => [i.id, i]));
}

/**
 * Price-change impact (TZ §5): for every product whose unit cost changed between the old and
 * the new ingredient list, returns old/new cost, old/new margin at the current price and
 * the new recommended price. Source of in-app notifications and the "impact" sheet.
 */
export function computeImpact(
  oldIngredients: readonly Ingredient[],
  newIngredients: readonly Ingredient[],
  recipes: readonly Recipe[],
  base: Omit<CalcContext, 'ingredients' | 'recipes'>,
): ImpactRow[] {
  const recipeMap = toMap(recipes);
  const oldCtx: CalcContext = { ...base, recipes: recipeMap, ingredients: toMap(oldIngredients) };
  const newCtx: CalcContext = { ...base, recipes: recipeMap, ingredients: toMap(newIngredients) };

  const rows: ImpactRow[] = [];
  for (const recipe of recipes) {
    const before = analyzeRecipe(recipe.id, oldCtx);
    const after = analyzeRecipe(recipe.id, newCtx);
    if (!before.ok || !after.ok) continue;
    if (before.cost.unitCost.eq(after.cost.unitCost)) continue;
    rows.push({
      recipeId: recipe.id,
      oldUnitCost: before.cost.unitCost,
      newUnitCost: after.cost.unitCost,
      oldMargin: before.current?.margin ?? null,
      newMargin: after.current?.margin ?? null,
      newRecommendedPrice: after.recommended.ok ? after.recommended.value.customerPrice : null,
      complete: after.complete,
    });
  }
  return rows;
}
