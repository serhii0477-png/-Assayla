import { analyzeRecipe, type RecipeAnalysis } from './analyze';
import { ingredientLineCost, type CalcContext, type CostBreakdown } from './cost';
import { Decimal, ONE, ZERO, clamp, pct, sum, type Dec } from './decimal';
import { evaluatePrice, type PriceEvaluation } from './pricing';
import { convert } from './units';
import type { Ingredient, Recipe, RecipeLine, Unit } from './types';

// ─── Hidden costs (TZ §7 feature 3) ─────────────────────────────────────────

export interface HiddenCosts {
  packaging: Dec;
  utilities: Dec;
  overhead: Dec;
  hiddenTime: Dec;
  /** Sum for the batch. */
  total: Dec;
  /** total / batch cost (0–1): "hidden costs = N% of the cost". */
  share: Dec;
}

/** What people usually forget: packaging, energy, losses/overheads and hidden time. */
export function hiddenCosts(cost: CostBreakdown): HiddenCosts {
  const total = sum([cost.packagingBatch, cost.utilities, cost.overhead, cost.hiddenLaborCost]);
  return {
    packaging: cost.packagingBatch,
    utilities: cost.utilities,
    overhead: cost.overhead,
    hiddenTime: cost.hiddenLaborCost,
    total,
    share: cost.batchCost.isZero() ? ZERO : total.div(cost.batchCost),
  };
}

export interface CostShares {
  /** Per-unit amounts; they add up to `unitCost`. */
  ingredients: Dec;
  packaging: Dec;
  /** Own work, including work inside sub-recipes and hidden time. */
  time: Dec;
  /** Utilities and overhead (losses, small supplies). */
  extras: Dec;
}

/** "Where the money goes" in one unit: ingredients, packaging, your time, everything else. */
export function costShares(cost: CostBreakdown): CostShares {
  const extras = cost.batchCost.isZero()
    ? ZERO
    : cost.utilities.plus(cost.overhead).times(cost.unitCost).div(cost.batchCost);
  const ingredients = cost.unitCost
    .minus(cost.packagingPerUnit)
    .minus(cost.laborPerUnit)
    .minus(extras);
  return {
    ingredients: Decimal.max(ingredients, ZERO),
    packaging: cost.packagingPerUnit,
    time: cost.laborPerUnit,
    extras,
  };
}

// ─── Scaling ────────────────────────────────────────────────────────────────

function scaleLine(line: RecipeLine, factor: Dec): RecipeLine {
  if (line.kind === 'custom') return { ...line, cost: line.cost.times(factor) };
  return { ...line, qty: line.qty.times(factor) };
}

/**
 * Batch × N: ingredients, yield and active time scale; packaging stays per unit and
 * utilities stay per batch (that is where a bigger batch saves money).
 */
export function scaleRecipe(recipe: Recipe, factor: Dec): Recipe {
  return {
    ...recipe,
    yieldQty: recipe.yieldQty.times(factor),
    activeMinutes: recipe.activeMinutes.times(factor),
    lines: recipe.lines.map((l) => scaleLine(l, factor)),
  };
}

// ─── What if? (TZ §7 feature 5) ─────────────────────────────────────────────

export interface WhatIfInput {
  /** Discount to the customer, 0–30 %. */
  discountPct: number;
  /** Change of all ingredient prices, −20…+20 %. */
  ingredientPricePct: number;
  /** Batch size multiplier, 0.5…5. */
  batchFactor: number;
}

export interface ScenarioNumbers {
  unitCost: Dec;
  evaluation: PriceEvaluation;
  /** Profit for the whole batch at this price. */
  batchProfit: Dec;
  yieldQty: Dec;
}

export interface WhatIfResult {
  /** Price the scenario starts from: the current price, or the recommended one. */
  basePrice: Dec;
  base: ScenarioNumbers;
  scenario: ScenarioNumbers;
}

function numbers(analysis: RecipeAnalysis, price: Dec, yieldQty: Dec): ScenarioNumbers {
  const evaluation = evaluatePrice(price, analysis.pricing);
  return {
    unitCost: analysis.cost.unitCost,
    evaluation,
    batchProfit: evaluation.profit.times(yieldQty),
    yieldQty,
  };
}

/** Recomputes profit, margin and pay per hour for a scenario. Nothing is saved. */
export function whatIf(
  recipeId: string,
  ctx: CalcContext,
  input: WhatIfInput,
): WhatIfResult | undefined {
  const base = analyzeRecipe(recipeId, ctx);
  const recipe = ctx.recipes.get(recipeId);
  if (!base.ok || !recipe) return undefined;
  const basePrice =
    recipe.currentPrice ?? (base.recommended.ok ? base.recommended.value.customerPrice : undefined);
  if (!basePrice) return undefined;

  const priceFactor = ONE.plus(pct(clamp(new Decimal(input.ingredientPricePct), -100, 1000)));
  const batch = Decimal.max(new Decimal(input.batchFactor), '0.01');
  const ingredients = new Map<string, Ingredient>();
  for (const [id, ing] of ctx.ingredients) {
    ingredients.set(id, {
      ...ing,
      purchasePrice: ing.purchasePrice?.times(priceFactor),
    });
  }
  const recipes = new Map(ctx.recipes);
  const scaled = scaleRecipe(recipe, batch);
  recipes.set(recipeId, scaled);
  const scenarioAnalysis = analyzeRecipe(recipeId, { ...ctx, ingredients, recipes });
  if (!scenarioAnalysis.ok) return undefined;

  const discount = ONE.minus(pct(clamp(new Decimal(input.discountPct), 0, 100)));
  return {
    basePrice,
    base: numbers(base, basePrice, recipe.yieldQty),
    scenario: numbers(scenarioAnalysis, basePrice.times(discount), scaled.yieldQty),
  };
}

// ─── Shopping list (TZ §7 feature 6) ────────────────────────────────────────

export interface ShoppingItem {
  ingredientId: string;
  /** Total needed (incl. losses), in the ingredient's purchase unit when convertible. */
  qty: Dec;
  unit: Unit;
  /** Packs to buy (rounded up); undefined when the quantity couldn't be converted. */
  packs?: Dec | undefined;
  /** Cost of the quantity needed; undefined when the price is unknown. */
  cost?: Dec | undefined;
}

export interface ShoppingList {
  factor: Dec;
  items: ShoppingItem[];
  /** Custom lines (labels with their scaled cost). */
  extras: { label: string; cost: Dec }[];
  /** Sum of known costs. */
  total: Dec;
  /** True when some items have no price or couldn't be converted. */
  incomplete: boolean;
}

interface Need {
  qty: Dec;
  unit: Unit;
}

/** Collects ingredient needs for `factor` batches, expanding sub-recipes. */
function collectNeeds(
  recipe: Recipe,
  factor: Dec,
  ctx: CalcContext,
  needs: Map<string, Need[]>,
  extras: { label: string; cost: Dec }[],
  stack: string[],
): void {
  if (stack.includes(recipe.id)) return; // cycles are rejected elsewhere
  const add = (id: string, qty: Dec, unit: Unit) => {
    const list = needs.get(id) ?? [];
    list.push({ qty, unit });
    needs.set(id, list);
  };
  for (const line of recipe.lines) {
    if (line.kind === 'custom') {
      extras.push({ label: line.label, cost: line.cost.times(factor) });
    } else if (line.kind === 'ingredient') {
      if (line.qty.gt(0)) add(line.refId, line.qty.times(factor), line.unit);
    } else {
      const sub = ctx.recipes.get(line.refId);
      if (!sub || sub.yieldQty.lte(0)) continue;
      const units = convert(line.qty, line.unit, sub.yieldUnit, ctx.settings.cupMl);
      if (!units.ok) continue;
      collectNeeds(sub, factor.times(units.value).div(sub.yieldQty), ctx, needs, extras, [
        ...stack,
        recipe.id,
      ]);
    }
  }
  const unitsMade = recipe.yieldQty.times(factor);
  for (const line of recipe.packaging) {
    if (line.kind === 'custom')
      extras.push({ label: line.label, cost: line.cost.times(unitsMade) });
    else if (line.qty.gt(0)) add(line.refId, line.qty.times(unitsMade), line.unit);
  }
}

/** "Make ×N": what to buy and what it costs. */
export function shoppingList(
  recipeId: string,
  ctx: CalcContext,
  factor: Dec,
): ShoppingList | undefined {
  const recipe = ctx.recipes.get(recipeId);
  if (!recipe) return undefined;
  const needs = new Map<string, Need[]>();
  const extras: { label: string; cost: Dec }[] = [];
  collectNeeds(recipe, factor, ctx, needs, extras, []);

  const items: ShoppingItem[] = [];
  let incomplete = false;
  for (const [ingredientId, list] of needs) {
    const ing = ctx.ingredients.get(ingredientId);
    if (!ing) {
      incomplete = true;
      continue;
    }
    // Sum in the purchase unit when every need converts; otherwise keep the first unit.
    const converted = list.map((n) =>
      convert(n.qty, n.unit, ing.purchaseUnit, ctx.settings.cupMl, ing),
    );
    const waste = ONE.minus(pct(clamp(new Decimal(ing.wastePct || 0), 0, 90)));
    if (converted.every((c) => c.ok)) {
      const qty = sum(converted.map((c) => (c.ok ? c.value : ZERO))).div(waste);
      const packs = ing.purchaseQty.gt(0)
        ? qty.div(ing.purchaseQty).toDecimalPlaces(0, Decimal.ROUND_CEIL)
        : undefined;
      const priced = ingredientLineCost(
        { qty: qty.times(waste), unit: ing.purchaseUnit },
        ing,
        ctx.settings.cupMl,
      );
      if (!priced.ok) incomplete = true;
      items.push({
        ingredientId,
        qty,
        unit: ing.purchaseUnit,
        packs,
        cost: priced.ok ? priced.cost : undefined,
      });
    } else {
      incomplete = true;
      const first = list[0];
      const sameUnit = list.every((n) => n.unit === first?.unit);
      items.push({
        ingredientId,
        qty: sameUnit ? sum(list.map((n) => n.qty)) : (first?.qty ?? ZERO),
        unit: first?.unit ?? ing.purchaseUnit,
      });
    }
  }
  const total = sum([...items.map((i) => i.cost ?? ZERO), ...extras.map((e) => e.cost)]);
  return { factor, items, extras, total, incomplete };
}

// ─── Channel comparison (TZ §7 feature 9, Pro) ──────────────────────────────

export interface ChannelComparisonRow {
  /** undefined = direct sales without a fee. */
  channelId: string | undefined;
  /** S for this channel's fees (rounding applied), or null when margin + fee ≥ 100%. */
  recommendedPrice: Dec | null;
  /** At the current price (or, without one, at this channel's recommended price). */
  evaluation: PriceEvaluation | null;
}

/** The same product priced for every sales channel, side by side. */
export function compareChannels(recipeId: string, ctx: CalcContext): ChannelComparisonRow[] {
  const recipe = ctx.recipes.get(recipeId);
  if (!recipe) return [];
  const ids: (string | undefined)[] = [undefined, ...ctx.channels.keys()];
  const rows: ChannelComparisonRow[] = [];
  for (const channelId of ids) {
    const a = analyzeRecipe(recipeId, ctx, { channelId: channelId ?? null });
    if (!a.ok) continue;
    const recommendedPrice = a.recommended.ok ? a.recommended.value.customerPrice : null;
    const price = recipe.currentPrice ?? recommendedPrice;
    rows.push({
      channelId,
      recommendedPrice,
      evaluation: price ? evaluatePrice(price, a.pricing) : null,
    });
  }
  return rows;
}
