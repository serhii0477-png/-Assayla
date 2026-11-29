import type { Dec } from './decimal';

/** Units the app understands (TZ §4). Base units: g (mass), ml (volume), pcs (count). */
export const UNITS = [
  'g',
  'kg',
  'ml',
  'l',
  'oz',
  'lb',
  'fl_oz',
  'cup',
  'tbsp',
  'tsp',
  'pcs',
] as const;
export type Unit = (typeof UNITS)[number];

export type Dimension = 'mass' | 'volume' | 'count';

export type IngredientKind = 'food' | 'candle' | 'soap' | 'packaging' | 'other';

export interface PricePoint {
  date: string; // ISO date
  purchasePrice: Dec;
  /** Package the price was for (lets charts compare per kg/l even if the package size changed). */
  purchaseQty?: Dec | undefined;
  purchaseUnit?: Unit | undefined;
}

export interface Ingredient {
  id: string;
  name: string;
  kind: IngredientKind;
  purchaseQty: Dec;
  purchaseUnit: Unit;
  /** Undefined = price not entered yet → results are marked incomplete. */
  purchasePrice?: Dec | undefined;
  densityGPerMl?: Dec | undefined;
  gramsPerPiece?: Dec | undefined;
  /** 0–90 %, clamped by the engine. */
  wastePct: number;
  priceHistory: PricePoint[];
  seedKey?: string | undefined;
  updatedAt: string;
}

export interface IngredientLine {
  id: string;
  kind: 'ingredient';
  refId: string;
  qty: Dec;
  unit: Unit;
}

export interface SubrecipeLine {
  id: string;
  kind: 'subrecipe';
  refId: string;
  /** Quantity in the sub-recipe's yield unit (or a unit of the same dimension). */
  qty: Dec;
  unit: Unit;
}

export interface CustomLine {
  id: string;
  kind: 'custom';
  label: string;
  /** Cost of this line for the whole batch. */
  cost: Dec;
}

export type RecipeLine = IngredientLine | SubrecipeLine | CustomLine;

/** Packaging is per ONE unit of the product (box, ribbon). */
export type PackagingLine = IngredientLine | CustomLine;

export type RecipeKind = IngredientKind;

export interface Recipe {
  id: string;
  name: string;
  kind: RecipeKind;
  yieldQty: Dec;
  yieldUnit: Unit;
  lines: RecipeLine[];
  packaging: PackagingLine[];
  /** Active minutes for the whole batch. */
  activeMinutes: Dec;
  /** Extra time (shopping, cleaning, messaging) as % of active minutes. */
  hiddenTimePct: number;
  utilitiesPerBatch: Dec;
  /** Other overheads as % of ingredient cost. */
  overheadPct: number;
  /** The price the maker sells at today (what the customer pays). */
  currentPrice?: Dec | undefined;
  targetMarginPct?: number | undefined;
  hourlyRate?: Dec | undefined;
  channelId?: string | undefined;
  templateKey?: string | undefined;
  /** Weight of one finished item in grams — for the price per kg. */
  unitWeightG?: Dec | undefined;
  /** Portions (slices) in one item — for the price per portion. */
  portionsPerUnit?: number | undefined;
  notes?: string | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface Channel {
  id: string;
  name: string;
  feePct: number;
  feeFixed: Dec;
}

export type PriceRounding = 'none' | '0.5' | '1' | '.99';

/** The part of Settings the engine needs. */
export interface CalcSettings {
  currency: string; // ISO 4217
  cupMl: Dec;
  hourlyRate: Dec;
  targetMarginPct: number;
  taxEnabled: boolean;
  taxRatePct: number;
  pricesIncludeTax: boolean;
  priceRounding: PriceRounding;
}
