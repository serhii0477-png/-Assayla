/**
 * Test builders for the domain (not used by the app).
 * The reference example is the chocolate cake from TZ §5.
 */
import { dec, type DecValue } from '../decimal';
import type { CalcContext } from '../cost';
import type {
  CalcSettings,
  Channel,
  Ingredient,
  IngredientLine,
  Recipe,
  RecipeLine,
  Unit,
} from '../types';

const NOW = '2026-11-29T00:00:00.000Z';

export function ingredient(
  id: string,
  qty: DecValue,
  unit: Unit,
  price: DecValue | undefined,
  extra: Partial<Ingredient> = {},
): Ingredient {
  return {
    id,
    name: id,
    kind: 'food',
    purchaseQty: dec(qty),
    purchaseUnit: unit,
    purchasePrice: price === undefined ? undefined : dec(price),
    wastePct: 0,
    priceHistory: [],
    updatedAt: NOW,
    ...extra,
  };
}

export function line(refId: string, qty: DecValue, unit: Unit, id = `l-${refId}`): IngredientLine {
  return { id, kind: 'ingredient', refId, qty: dec(qty), unit };
}

export function recipe(id: string, extra: Partial<Recipe> = {}): Recipe {
  return {
    id,
    name: id,
    kind: 'food',
    yieldQty: dec(1),
    yieldUnit: 'pcs',
    lines: [] as RecipeLine[],
    packaging: [],
    activeMinutes: dec(0),
    hiddenTimePct: 0,
    utilitiesPerBatch: dec(0),
    overheadPct: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...extra,
  };
}

export function settings(extra: Partial<CalcSettings> = {}): CalcSettings {
  return {
    currency: 'USD',
    cupMl: dec(240),
    hourlyRate: dec(15),
    targetMarginPct: 30,
    taxEnabled: false,
    taxRatePct: 0,
    pricesIncludeTax: false,
    priceRounding: 'none',
    ...extra,
  };
}

export function context(
  ingredients: Ingredient[],
  recipes: Recipe[],
  calcSettings: CalcSettings = settings(),
  channels: Channel[] = [],
): CalcContext {
  return {
    ingredients: new Map(ingredients.map((i) => [i.id, i])),
    recipes: new Map(recipes.map((r) => [r.id, r])),
    channels: new Map(channels.map((c) => [c.id, c])),
    settings: calcSettings,
  };
}

/** TZ §5 reference: chocolate cake, USD, yield 1, 90 min, 15 USD/h, box 1.20, utilities 1.00. */
export function referenceIngredients(): Ingredient[] {
  return [
    ingredient('flour', 1000, 'g', '2.00', { densityGPerMl: dec('0.53') }),
    ingredient('sugar', 1000, 'g', '1.50'),
    ingredient('butter', 200, 'g', '3.00'),
    ingredient('eggs', 10, 'pcs', '3.00', { gramsPerPiece: dec(50) }),
    ingredient('cocoa', 100, 'g', '4.00'),
  ];
}

export function referenceCake(extra: Partial<Recipe> = {}): Recipe {
  return recipe('cake', {
    name: 'Chocolate cake',
    yieldQty: dec(1),
    yieldUnit: 'pcs',
    lines: [
      line('flour', 300, 'g'),
      line('sugar', 250, 'g'),
      line('butter', 200, 'g'),
      line('eggs', 4, 'pcs'),
      line('cocoa', 50, 'g'),
    ],
    packaging: [{ id: 'box', kind: 'custom', label: 'Box', cost: dec('1.20') }],
    activeMinutes: dec(90),
    hiddenTimePct: 0,
    utilitiesPerBatch: dec('1.00'),
    ...extra,
  });
}

export function referenceContext(
  cake: Recipe = referenceCake(),
  extra: Partial<CalcSettings> = {},
  channels: Channel[] = [],
): CalcContext {
  return context(referenceIngredients(), [cake], settings(extra), channels);
}
