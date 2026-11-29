import type { CalcContext } from './cost';
import { Decimal, ZERO, sum, type Dec } from './decimal';
import type { Recipe } from './types';
import { convert } from './units';

/**
 * Price per kilogram and per portion (many makers sell cakes by weight or by the slice).
 * `weightG` — weight of one finished item in grams; `portions` — portions in one item.
 * Values are exact; rounding to the currency happens at display time.
 */
export interface PortionPrices {
  perKg?: Dec | undefined;
  perPortion?: Dec | undefined;
}

const THOUSAND = new Decimal(1000);

export function portionPrices(
  price: Dec,
  weightG: Dec | undefined,
  portions: number | undefined,
): PortionPrices {
  return {
    perKg: weightG && weightG.gt(0) ? price.times(THOUSAND).div(weightG) : undefined,
    perPortion: portions && portions >= 1 ? price.div(portions) : undefined,
  };
}

/**
 * Rough weight of one item = weight of all ingredients ÷ yield, in grams. Only a hint for the
 * "weight of one item" field (baking loses some water). Undefined when it can't be known:
 * a sub-recipe line, an ingredient without density/piece weight, or a missing ingredient.
 */
export function ingredientsWeightPerUnit(recipe: Recipe, ctx: CalcContext): Dec | undefined {
  if (!recipe.yieldQty.gt(0)) return undefined;
  const grams: Dec[] = [];
  let hasIngredient = false;
  for (const line of recipe.lines) {
    if (line.kind === 'custom') continue; // money-only line, no weight
    if (line.kind === 'subrecipe') return undefined;
    const ing = ctx.ingredients.get(line.refId);
    if (!ing) return undefined;
    const g = convert(line.qty, line.unit, 'g', ctx.settings.cupMl, {
      densityGPerMl: ing.densityGPerMl,
      gramsPerPiece: ing.gramsPerPiece,
    });
    if (!g.ok) return undefined;
    grams.push(g.value);
    hasIngredient = true;
  }
  if (!hasIngredient) return undefined;
  const total = sum(grams);
  return total.gt(ZERO) ? total.div(recipe.yieldQty) : undefined;
}
