import { Decimal, type Dec } from './decimal';
import type { Dimension, Unit } from './types';

/** Exact factors to base units (TZ §5). `cup` depends on settings and is handled separately. */
const FACTORS: Record<Exclude<Unit, 'cup'>, { dim: Dimension; factor: Dec }> = {
  g: { dim: 'mass', factor: new Decimal(1) },
  kg: { dim: 'mass', factor: new Decimal(1000) },
  oz: { dim: 'mass', factor: new Decimal('28.3495') },
  lb: { dim: 'mass', factor: new Decimal('453.592') },
  ml: { dim: 'volume', factor: new Decimal(1) },
  l: { dim: 'volume', factor: new Decimal(1000) },
  fl_oz: { dim: 'volume', factor: new Decimal('29.5735') },
  tbsp: { dim: 'volume', factor: new Decimal(15) },
  tsp: { dim: 'volume', factor: new Decimal(5) },
  pcs: { dim: 'count', factor: new Decimal(1) },
};

export const BASE_UNIT: Record<Dimension, Unit> = { mass: 'g', volume: 'ml', count: 'pcs' };

export const CUP_ML = { metric: new Decimal(250), us: new Decimal(240) } as const;

export function dimensionOf(unit: Unit): Dimension {
  return unit === 'cup' ? 'volume' : FACTORS[unit].dim;
}

/** Factor to the dimension's base unit (g / ml / pcs). */
export function unitFactor(unit: Unit, cupMl: Dec): Dec {
  return unit === 'cup' ? cupMl : FACTORS[unit].factor;
}

export function toBase(qty: Dec, unit: Unit, cupMl: Dec): Dec {
  return qty.times(unitFactor(unit, cupMl));
}

export function fromBase(baseQty: Dec, unit: Unit, cupMl: Dec): Dec {
  return baseQty.div(unitFactor(unit, cupMl));
}

/** Physical properties that allow crossing dimensions. */
export interface ConversionProps {
  densityGPerMl?: Dec | undefined;
  gramsPerPiece?: Dec | undefined;
}

export type ConversionError = 'needs_density' | 'needs_piece_weight';

export type ConversionResult = { ok: true; value: Dec } | { ok: false; error: ConversionError };

function usable(v: Dec | undefined): v is Dec {
  return v !== undefined && v.isFinite() && v.gt(0);
}

/** Converts a base-unit amount into grams. Never guesses: missing data → typed error. */
function baseToGrams(
  value: Dec,
  dim: Dimension,
  props: ConversionProps,
): { ok: true; value: Dec } | { ok: false; error: ConversionError } {
  switch (dim) {
    case 'mass':
      return { ok: true, value };
    case 'volume':
      return usable(props.densityGPerMl)
        ? { ok: true, value: value.times(props.densityGPerMl) }
        : { ok: false, error: 'needs_density' };
    case 'count':
      return usable(props.gramsPerPiece)
        ? { ok: true, value: value.times(props.gramsPerPiece) }
        : { ok: false, error: 'needs_piece_weight' };
  }
}

function gramsToBase(grams: Dec, dim: Dimension, props: ConversionProps): ConversionResult {
  switch (dim) {
    case 'mass':
      return { ok: true, value: grams };
    case 'volume':
      return usable(props.densityGPerMl)
        ? { ok: true, value: grams.div(props.densityGPerMl) }
        : { ok: false, error: 'needs_density' };
    case 'count':
      return usable(props.gramsPerPiece)
        ? { ok: true, value: grams.div(props.gramsPerPiece) }
        : { ok: false, error: 'needs_piece_weight' };
  }
}

/**
 * Converts `qty unit` into `target` unit. Same dimension → exact factors;
 * volume ↔ mass via density; pieces ↔ mass via piece weight; pieces ↔ volume via both.
 */
export function convert(
  qty: Dec,
  unit: Unit,
  target: Unit,
  cupMl: Dec,
  props: ConversionProps = {},
): ConversionResult {
  const fromDim = dimensionOf(unit);
  const toDim = dimensionOf(target);
  const base = toBase(qty, unit, cupMl);
  if (fromDim === toDim) return { ok: true, value: fromBase(base, target, cupMl) };

  const grams = baseToGrams(base, fromDim, props);
  if (!grams.ok) return grams;
  const targetBase = gramsToBase(grams.value, toDim, props);
  if (!targetBase.ok) return targetBase;
  return { ok: true, value: fromBase(targetBase.value, target, cupMl) };
}

// ─── Price per kg / l / piece and "how much does a cup weigh?" ───────────────

export type PriceBasis = 'kg' | 'l' | 'pcs';

/**
 * Price normalised to 1 kg, 1 l or 1 piece (for comparing packs of different sizes).
 * Undefined when there is no price or the pack size is 0.
 */
export function pricePerBasis(
  price: Dec | undefined,
  qty: Dec,
  unit: Unit,
  cupMl: Dec,
): { value: Dec; basis: PriceBasis } | undefined {
  if (!price || !qty.gt(0)) return undefined;
  const dim = dimensionOf(unit);
  const base = toBase(qty, unit, cupMl); // g, ml or pcs
  const perBase = price.div(base);
  if (dim === 'mass') return { value: perBase.times(1000), basis: 'kg' };
  if (dim === 'volume') return { value: perBase.times(1000), basis: 'l' };
  return { value: perBase, basis: 'pcs' };
}

/** "A cup weighs 132 g" → density g/ml (TZ §5: the UI asks one question in cups). */
export function densityFromCupGrams(grams: Dec, cupMl: Dec): Dec {
  return grams.div(cupMl);
}

export function cupGramsFromDensity(density: Dec, cupMl: Dec): Dec {
  return density.times(cupMl);
}
