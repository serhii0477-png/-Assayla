import { ONE, ZERO, pct, type Dec } from './decimal';
import { roundPriceUp } from './money';
import type { CalcSettings, Channel } from './types';

export type MarginStatus = 'loss' | 'caution' | 'good';

/** Everything needed to price one unit. All fractions are 0–1 (not percents). */
export interface PricingInput {
  /** C_u */
  unitCost: Dec;
  /** L — labour cost inside one unit */
  laborPerUnit: Dec;
  /** t — hours of work inside one unit */
  hoursPerUnit: Dec;
  /** m */
  targetMargin: Dec;
  /** R — desired pay per hour */
  hourlyRate: Dec;
  /** f_pct */
  feePct: Dec;
  /** f_fix */
  feeFixed: Dec;
  settings: Pick<
    CalcSettings,
    'currency' | 'taxEnabled' | 'taxRatePct' | 'pricesIncludeTax' | 'priceRounding'
  >;
}

export interface PriceEvaluation {
  /** Price the customer pays (incl. tax when prices include tax). */
  customerPrice: Dec;
  /** S — price without tax; all margins are computed on it. */
  netPrice: Dec;
  profit: Dec;
  /** profit / S; null when S = 0 */
  margin: Dec | null;
  /** profit / C_u; null when C_u = 0. Shown only on request (TZ §5). */
  markup: Dec | null;
  /** H — real pay per hour; null when there is no working time */
  hourlyPay: Dec | null;
  status: MarginStatus;
  /** H < R → "Your hour costs more than you earn" */
  hourlyBelowRate: boolean;
}

export type RecommendationError = { code: 'margin_fee_too_high' };

export interface Recommendation {
  /** Exact S from the formula, before rounding. */
  exactNetPrice: Dec;
  /** Customer price after the rounding setting (rounded UP only). */
  customerPrice: Dec;
  /** Evaluation at the rounded price — shows the actual margin after rounding. */
  evaluation: PriceEvaluation;
}

export type RecommendationResult =
  { ok: true; value: Recommendation } | { ok: false; error: RecommendationError };

/** Margins are compared with a tiny tolerance so the exact recommended price is never "caution". */
const MARGIN_COMPARE_DP = 10;

export function marginStatus(margin: Dec | null, target: Dec): MarginStatus {
  if (margin === null) return 'loss';
  const m = margin.toDecimalPlaces(MARGIN_COMPARE_DP);
  if (m.lt(0)) return 'loss';
  if (m.lt(target.toDecimalPlaces(MARGIN_COMPARE_DP))) return 'caution';
  return 'good';
}

/** Customer price = S × (1 + tax) only when tax is enabled and prices include it (TZ §5). */
export function taxFactor(settings: PricingInput['settings']): Dec {
  return settings.taxEnabled && settings.pricesIncludeTax
    ? ONE.plus(pct(settings.taxRatePct))
    : ONE;
}

/** profit = S(1 − f) − f_fix − C_u;  H = (S(1 − f) − f_fix − (C_u − L)) / t */
export function evaluatePrice(customerPrice: Dec, input: PricingInput): PriceEvaluation {
  const S = customerPrice.div(taxFactor(input.settings));
  const afterFees = S.times(ONE.minus(input.feePct)).minus(input.feeFixed);
  const profit = afterFees.minus(input.unitCost);
  const margin = S.isZero() ? null : profit.div(S);
  const markup = input.unitCost.isZero() ? null : profit.div(input.unitCost);
  const hourlyPay = input.hoursPerUnit.gt(0)
    ? afterFees.minus(input.unitCost.minus(input.laborPerUnit)).div(input.hoursPerUnit)
    : null;
  return {
    customerPrice,
    netPrice: S,
    profit,
    margin,
    markup,
    hourlyPay,
    status: marginStatus(margin, input.targetMargin),
    hourlyBelowRate: hourlyPay !== null && hourlyPay.lt(input.hourlyRate),
  };
}

/** S = (C_u + f_fix) / (1 − m − f_pct), then rounding (up only) on the customer price. */
export function recommendPrice(input: PricingInput): RecommendationResult {
  const denominator = ONE.minus(input.targetMargin).minus(input.feePct);
  if (denominator.lte(0)) return { ok: false, error: { code: 'margin_fee_too_high' } };

  const exactNetPrice = input.unitCost.plus(input.feeFixed).div(denominator);
  const tax = taxFactor(input.settings);
  const customerPrice = roundPriceUp(
    exactNetPrice.times(tax),
    input.settings.priceRounding,
    input.settings.currency,
  );
  return {
    ok: true,
    value: { exactNetPrice, customerPrice, evaluation: evaluatePrice(customerPrice, input) },
  };
}

export function channelFees(channel: Channel | undefined): { feePct: Dec; feeFixed: Dec } {
  if (!channel) return { feePct: ZERO, feeFixed: ZERO };
  return { feePct: pct(channel.feePct), feeFixed: channel.feeFixed };
}
