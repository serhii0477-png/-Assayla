import { Decimal, ONE, ZERO, clamp, pct, sum, type Dec } from './decimal';
import { convert, dimensionOf } from './units';
import type {
  CalcSettings,
  Channel,
  CustomLine,
  Ingredient,
  IngredientLine,
  PackagingLine,
  Recipe,
  RecipeLine,
  SubrecipeLine,
} from './types';

export interface CalcContext {
  ingredients: ReadonlyMap<string, Ingredient>;
  recipes: ReadonlyMap<string, Recipe>;
  channels: ReadonlyMap<string, Channel>;
  settings: CalcSettings;
}

/** Problems that make a result incomplete (the price is not final), but not invalid. */
export type Issue =
  | { code: 'missing_price'; ingredientId: string }
  | { code: 'needs_density'; ingredientId: string }
  | { code: 'needs_piece_weight'; ingredientId: string }
  | { code: 'missing_ingredient'; refId: string }
  | { code: 'missing_subrecipe'; refId: string }
  | { code: 'subrecipe_unit_mismatch'; refId: string }
  | { code: 'subrecipe_invalid'; refId: string };

/** Problems that make a calculation impossible. */
export type CalcError =
  | { code: 'invalid_yield'; recipeId: string }
  | { code: 'cycle'; path: string[] }
  | { code: 'recipe_not_found'; recipeId: string };

export interface LineCost {
  lineId: string;
  /** Undefined when the line could not be priced (see `issue`). */
  cost: Dec | undefined;
  issue?: Issue | undefined;
  /** Zero-quantity lines are ignored (TZ §5). */
  ignored?: boolean | undefined;
}

export interface CostBreakdown {
  lineCosts: LineCost[];
  packagingCosts: LineCost[];
  /** Σ C_line for the batch (ingredients, sub-recipes, custom lines). */
  ingredientsCost: Dec;
  packagingPerUnit: Dec;
  /** Y · C_pack */
  packagingBatch: Dec;
  /** T·(1+h) — own minutes for the batch, including hidden time. */
  laborMinutes: Dec;
  /** Own labour cost for the batch. */
  laborCost: Dec;
  /** Part of `laborCost` that pays for hidden time (shopping, cleaning, messages). */
  hiddenLaborCost: Dec;
  utilities: Dec;
  /** o · Σ C_line */
  overhead: Dec;
  batchCost: Dec;
  /** C_u */
  unitCost: Dec;
  /** L — labour cost in one unit, including labour inside sub-recipes. */
  laborPerUnit: Dec;
  /** t — hours of work in one unit, including sub-recipes. */
  hoursPerUnit: Dec;
  hourlyRate: Dec;
}

export type CostResult =
  | { ok: true; complete: boolean; issues: Issue[]; cost: CostBreakdown }
  | { ok: false; error: CalcError };

const MAX_WASTE_PCT = 90;

function issueKey(issue: Issue): string {
  return `${issue.code}:${'ingredientId' in issue ? issue.ingredientId : issue.refId}`;
}

function addIssue(list: Issue[], issue: Issue): void {
  const key = issueKey(issue);
  if (!list.some((i) => issueKey(i) === key)) list.push(issue);
}

function hasPrice(ing: Ingredient): ing is Ingredient & { purchasePrice: Dec } {
  return (
    ing.purchasePrice !== undefined &&
    ing.purchasePrice.isFinite() &&
    ing.purchasePrice.gte(0) &&
    ing.purchaseQty.isFinite() &&
    ing.purchaseQty.gt(0)
  );
}

/** C_line = q · P/Q · 1/(1 − w) — q converted into the purchase unit. */
export function ingredientLineCost(
  line: Pick<IngredientLine, 'qty' | 'unit'>,
  ing: Ingredient,
  cupMl: Dec,
): { ok: true; cost: Dec } | { ok: false; issue: Issue } {
  if (!hasPrice(ing)) return { ok: false, issue: { code: 'missing_price', ingredientId: ing.id } };
  const converted = convert(line.qty, line.unit, ing.purchaseUnit, cupMl, ing);
  if (!converted.ok) return { ok: false, issue: { code: converted.error, ingredientId: ing.id } };
  const waste = pct(clamp(new Decimal(ing.wastePct || 0), 0, MAX_WASTE_PCT));
  const cost = converted.value.times(ing.purchasePrice).div(ing.purchaseQty).div(ONE.minus(waste));
  return { ok: true, cost };
}

interface SubShare {
  labor: Dec;
  hours: Dec;
}

class CostEngine {
  private readonly cache = new Map<string, CostResult>();

  constructor(private readonly ctx: CalcContext) {}

  compute(recipeId: string, stack: string[] = []): CostResult {
    const cached = this.cache.get(recipeId);
    if (cached) return cached;

    if (stack.includes(recipeId)) {
      return { ok: false, error: { code: 'cycle', path: [...stack, recipeId] } };
    }
    const recipe = this.ctx.recipes.get(recipeId);
    if (!recipe) return { ok: false, error: { code: 'recipe_not_found', recipeId } };

    const result = this.computeRecipe(recipe, [...stack, recipeId]);
    this.cache.set(recipeId, result);
    return result;
  }

  private computeRecipe(recipe: Recipe, stack: string[]): CostResult {
    if (!recipe.yieldQty.isFinite() || recipe.yieldQty.lte(0)) {
      return { ok: false, error: { code: 'invalid_yield', recipeId: recipe.id } };
    }
    const { settings } = this.ctx;
    const issues: Issue[] = [];
    const subShares: SubShare[] = [];

    const lineCosts: LineCost[] = [];
    for (const line of recipe.lines) {
      const r = this.lineCost(line, stack, issues, subShares);
      if ('error' in r) return { ok: false, error: r.error };
      lineCosts.push(r);
    }
    const packagingCosts = recipe.packaging.map((line) => this.packagingCost(line, issues));

    const Y = recipe.yieldQty;
    const ingredientsCost = sum(lineCosts.map((l) => l.cost ?? ZERO));
    const packagingPerUnit = sum(packagingCosts.map((l) => l.cost ?? ZERO));
    const packagingBatch = packagingPerUnit.times(Y);

    const hourlyRate = recipe.hourlyRate ?? settings.hourlyRate;
    const laborMinutes = recipe.activeMinutes.times(ONE.plus(pct(recipe.hiddenTimePct || 0)));
    const laborCost = laborMinutes.div(60).times(hourlyRate);
    const hiddenLaborCost = recipe.activeMinutes
      .times(pct(recipe.hiddenTimePct || 0))
      .div(60)
      .times(hourlyRate);
    const utilities = recipe.utilitiesPerBatch;
    const overhead = ingredientsCost.times(pct(recipe.overheadPct || 0));

    const batchCost = ingredientsCost
      .plus(packagingBatch)
      .plus(laborCost)
      .plus(utilities)
      .plus(overhead);
    const unitCost = batchCost.div(Y);

    const subLabor = sum(subShares.map((s) => s.labor));
    const subHours = sum(subShares.map((s) => s.hours));
    const laborPerUnit = laborCost.plus(subLabor).div(Y);
    const hoursPerUnit = laborMinutes.div(60).plus(subHours).div(Y);

    return {
      ok: true,
      complete: issues.length === 0,
      issues,
      cost: {
        lineCosts,
        packagingCosts,
        ingredientsCost,
        packagingPerUnit,
        packagingBatch,
        laborMinutes,
        laborCost,
        hiddenLaborCost,
        utilities,
        overhead,
        batchCost,
        unitCost,
        laborPerUnit,
        hoursPerUnit,
        hourlyRate,
      },
    };
  }

  private lineCost(
    line: RecipeLine,
    stack: string[],
    issues: Issue[],
    subShares: SubShare[],
  ): LineCost | { error: CalcError } {
    switch (line.kind) {
      case 'custom':
        return this.customCost(line);
      case 'ingredient':
        return this.ingredientCost(line, issues);
      case 'subrecipe':
        return this.subrecipeCost(line, stack, issues, subShares);
    }
  }

  private packagingCost(line: PackagingLine, issues: Issue[]): LineCost {
    return line.kind === 'custom' ? this.customCost(line) : this.ingredientCost(line, issues);
  }

  private customCost(line: CustomLine): LineCost {
    return { lineId: line.id, cost: line.cost };
  }

  private ingredientCost(line: IngredientLine, issues: Issue[]): LineCost {
    if (line.qty.lte(0)) return { lineId: line.id, cost: ZERO, ignored: true };
    const ing = this.ctx.ingredients.get(line.refId);
    if (!ing) {
      const issue: Issue = { code: 'missing_ingredient', refId: line.refId };
      addIssue(issues, issue);
      return { lineId: line.id, cost: undefined, issue };
    }
    const r = ingredientLineCost(line, ing, this.ctx.settings.cupMl);
    if (!r.ok) {
      addIssue(issues, r.issue);
      return { lineId: line.id, cost: undefined, issue: r.issue };
    }
    return { lineId: line.id, cost: r.cost };
  }

  /** Sub-recipe: unit cost of the sub-recipe × quantity in its yield units (TZ §5). */
  private subrecipeCost(
    line: SubrecipeLine,
    stack: string[],
    issues: Issue[],
    subShares: SubShare[],
  ): LineCost | { error: CalcError } {
    if (line.qty.lte(0)) return { lineId: line.id, cost: ZERO, ignored: true };
    const sub = this.ctx.recipes.get(line.refId);
    if (!sub) {
      const issue: Issue = { code: 'missing_subrecipe', refId: line.refId };
      addIssue(issues, issue);
      return { lineId: line.id, cost: undefined, issue };
    }
    const subResult = this.compute(sub.id, stack);
    if (!subResult.ok) {
      if (subResult.error.code === 'cycle') return { error: subResult.error };
      const issue: Issue = { code: 'subrecipe_invalid', refId: sub.id };
      addIssue(issues, issue);
      return { lineId: line.id, cost: undefined, issue };
    }
    if (dimensionOf(line.unit) !== dimensionOf(sub.yieldUnit)) {
      const issue: Issue = { code: 'subrecipe_unit_mismatch', refId: sub.id };
      addIssue(issues, issue);
      return { lineId: line.id, cost: undefined, issue };
    }
    const conv = convert(line.qty, line.unit, sub.yieldUnit, this.ctx.settings.cupMl);
    // Same dimension → conversion cannot fail.
    const units = conv.ok ? conv.value : ZERO;

    for (const issue of subResult.issues) addIssue(issues, issue);
    subShares.push({
      labor: subResult.cost.laborPerUnit.times(units),
      hours: subResult.cost.hoursPerUnit.times(units),
    });
    return { lineId: line.id, cost: subResult.cost.unitCost.times(units) };
  }
}

/** Computes the cost of a recipe (and its sub-recipes) from current data. Results are never stored. */
export function computeCost(recipeId: string, ctx: CalcContext): CostResult {
  return new CostEngine(ctx).compute(recipeId);
}

/** Returns the cycle path if adding `childId` as a sub-recipe of `parentId` would create a cycle. */
export function findCycle(
  parentId: string,
  childId: string,
  recipes: ReadonlyMap<string, Recipe>,
): string[] | undefined {
  const visited = new Set<string>();
  const walk = (id: string, path: string[]): string[] | undefined => {
    if (id === parentId) return [...path, id];
    if (visited.has(id)) return undefined;
    visited.add(id);
    const recipe = recipes.get(id);
    if (!recipe) return undefined;
    for (const line of recipe.lines) {
      if (line.kind !== 'subrecipe') continue;
      const found = walk(line.refId, [...path, id]);
      if (found) return found;
    }
    return undefined;
  };
  return walk(childId, [parentId]);
}
