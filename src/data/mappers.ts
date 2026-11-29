import {
  dec,
  type Channel,
  type CustomLine,
  type Dec,
  type Ingredient,
  type IngredientLine,
  type PackagingLine,
  type Recipe,
  type RecipeLine,
  type CalcSettings,
} from '../domain';
import type {
  ChannelRecord,
  IngredientRecord,
  PackagingLineRecord,
  RecipeLineRecord,
  RecipeRecord,
  SettingsRecord,
} from './schema';

/** Storage ↔ domain. Decimals are stored as exact strings and never pass through `number`. */

const opt = (v: string | undefined): Dec | undefined => (v === undefined ? undefined : dec(v));
const str = (v: Dec | undefined): string | undefined =>
  v === undefined ? undefined : v.toString();

/** Removes keys whose value is undefined (IndexedDB/JSON-friendly, exactOptionalPropertyTypes-safe). */
export function compact<T extends object>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

export function toIngredient(r: IngredientRecord): Ingredient {
  return {
    id: r.id,
    name: r.name,
    kind: r.kind,
    purchaseQty: dec(r.purchaseQty),
    purchaseUnit: r.purchaseUnit,
    purchasePrice: opt(r.purchasePrice),
    densityGPerMl: opt(r.densityGPerMl),
    gramsPerPiece: opt(r.gramsPerPiece),
    wastePct: r.wastePct,
    priceHistory: r.priceHistory.map((p) => ({
      date: p.date,
      purchasePrice: dec(p.purchasePrice),
      purchaseQty: opt(p.purchaseQty),
      purchaseUnit: p.purchaseUnit,
    })),
    seedKey: r.seedKey,
    updatedAt: r.updatedAt,
  };
}

function lineToDomain(l: RecipeLineRecord): RecipeLine {
  if (l.kind === 'custom') return { id: l.id, kind: 'custom', label: l.label, cost: dec(l.cost) };
  return { id: l.id, kind: l.kind, refId: l.refId, qty: dec(l.qty), unit: l.unit };
}

function lineToRecord(l: RecipeLine): RecipeLineRecord {
  if (l.kind === 'custom')
    return { id: l.id, kind: 'custom', label: l.label, cost: l.cost.toString() };
  return { id: l.id, kind: l.kind, refId: l.refId, qty: l.qty.toString(), unit: l.unit };
}

function packagingToDomain(l: PackagingLineRecord): PackagingLine {
  return lineToDomain(l) as IngredientLine | CustomLine;
}

function packagingToRecord(l: PackagingLine): PackagingLineRecord {
  return lineToRecord(l) as PackagingLineRecord;
}

export function toRecipe(r: RecipeRecord): Recipe {
  return {
    id: r.id,
    name: r.name,
    kind: r.kind,
    yieldQty: dec(r.yieldQty),
    yieldUnit: r.yieldUnit,
    lines: r.lines.map(lineToDomain),
    packaging: r.packaging.map(packagingToDomain),
    activeMinutes: dec(r.activeMinutes),
    hiddenTimePct: r.hiddenTimePct,
    utilitiesPerBatch: dec(r.utilitiesPerBatch),
    overheadPct: r.overheadPct,
    currentPrice: opt(r.currentPrice),
    targetMarginPct: r.targetMarginPct,
    hourlyRate: opt(r.hourlyRate),
    channelId: r.channelId,
    templateKey: r.templateKey,
    unitWeightG: opt(r.unitWeightG),
    portionsPerUnit: r.portionsPerUnit,
    notes: r.notes,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export function fromRecipe(r: Recipe): RecipeRecord {
  return compact({
    id: r.id,
    name: r.name,
    kind: r.kind,
    yieldQty: r.yieldQty.toString(),
    yieldUnit: r.yieldUnit,
    lines: r.lines.map(lineToRecord),
    packaging: r.packaging.map(packagingToRecord),
    activeMinutes: r.activeMinutes.toString(),
    hiddenTimePct: r.hiddenTimePct,
    utilitiesPerBatch: r.utilitiesPerBatch.toString(),
    overheadPct: r.overheadPct,
    currentPrice: str(r.currentPrice),
    targetMarginPct: r.targetMarginPct,
    hourlyRate: str(r.hourlyRate),
    channelId: r.channelId,
    templateKey: r.templateKey,
    unitWeightG: str(r.unitWeightG),
    portionsPerUnit: r.portionsPerUnit,
    notes: r.notes,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  });
}

export function toChannel(r: ChannelRecord): Channel {
  return { id: r.id, name: r.name, feePct: r.feePct, feeFixed: dec(r.feeFixed) };
}

export function toCalcSettings(s: SettingsRecord): CalcSettings {
  return {
    currency: s.currency,
    cupMl: dec(s.cupMl),
    hourlyRate: dec(s.hourlyRate),
    targetMarginPct: s.targetMarginPct,
    taxEnabled: s.taxEnabled,
    taxRatePct: s.taxRatePct,
    pricesIncludeTax: s.pricesIncludeTax,
    priceRounding: s.priceRounding,
  };
}
