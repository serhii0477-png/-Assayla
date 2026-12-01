import { z } from 'zod';
import { SUPPORTED_LANGUAGES } from '../config';
import { UNITS } from '../domain';
import { ILLUSTRATIONS, TONES } from './looks';

/**
 * Storage/backup record schemas. Records are what IndexedDB and the backup file hold:
 * all decimals are strings (exact), dates are ISO strings. Domain objects (with Decimal)
 * are produced by `mappers.ts`. These schemas also validate imported backups (TZ §4).
 */

const decimalString = z.string().regex(/^-?\d+(\.\d+)?$/, 'decimal string');
const isoDate = z.string().min(10);
const id = z.string().min(1).max(64);

export const unitSchema = z.enum(UNITS);
export const ingredientKindSchema = z.enum(['food', 'candle', 'soap', 'packaging', 'other']);

export const pricePointSchema = z.object({
  date: isoDate,
  purchasePrice: decimalString,
  purchaseQty: decimalString.optional(),
  purchaseUnit: unitSchema.optional(),
});

export const ingredientRecordSchema = z.object({
  id,
  name: z.string().max(200),
  kind: ingredientKindSchema,
  purchaseQty: decimalString,
  purchaseUnit: unitSchema,
  purchasePrice: decimalString.optional(),
  densityGPerMl: decimalString.optional(),
  gramsPerPiece: decimalString.optional(),
  wastePct: z.number().min(0).max(90),
  priceHistory: z.array(pricePointSchema),
  seedKey: z.string().optional(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

const ingredientLineSchema = z.object({
  id,
  kind: z.literal('ingredient'),
  refId: id,
  qty: decimalString,
  unit: unitSchema,
});
const subrecipeLineSchema = z.object({
  id,
  kind: z.literal('subrecipe'),
  refId: id,
  qty: decimalString,
  unit: unitSchema,
});
const customLineSchema = z.object({
  id,
  kind: z.literal('custom'),
  label: z.string().max(200),
  cost: decimalString,
});

/** A picture and colour the person chose for a product or a "What do you make?" tile. */
export const lookSchema = z.object({
  illustration: z.enum(ILLUSTRATIONS),
  tone: z.enum(TONES),
});

/** The person's own tile in a "What do you make?" section. */
export const pickerItemSchema = z.object({
  id,
  group: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(80),
  look: lookSchema,
  /** Made from one of the person's products (copied when picked); otherwise an empty product. */
  sourceRecipeId: id.optional(),
  createdAt: isoDate,
});

/** A section the person made in "What are we working on?" (key `my:<id>`). */
export const pickerSectionSchema = z.object({
  id,
  name: z.string().trim().min(1).max(60),
  look: lookSchema,
  createdAt: isoDate,
});

/** Changes to a built-in tile: another name or picture, or hidden from its section. */
export const pickerEditSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  look: lookSchema.optional(),
  hidden: z.boolean().optional(),
});

export const recipeLineSchema = z.discriminatedUnion('kind', [
  ingredientLineSchema,
  subrecipeLineSchema,
  customLineSchema,
]);
export const packagingLineSchema = z.discriminatedUnion('kind', [
  ingredientLineSchema,
  customLineSchema,
]);

export const recipeRecordSchema = z.object({
  id,
  name: z.string().max(200),
  kind: ingredientKindSchema,
  yieldQty: decimalString,
  yieldUnit: unitSchema,
  lines: z.array(recipeLineSchema),
  packaging: z.array(packagingLineSchema),
  activeMinutes: decimalString,
  hiddenTimePct: z.number().min(0).max(500),
  utilitiesPerBatch: decimalString,
  overheadPct: z.number().min(0).max(500),
  currentPrice: decimalString.optional(),
  targetMarginPct: z.number().min(0).max(99).optional(),
  hourlyRate: decimalString.optional(),
  channelId: id.optional(),
  templateKey: z.string().optional(),
  /** Picture and colour the person chose (otherwise by template / kind). */
  look: lookSchema.optional(),
  /** Weight of one finished item in grams (price per kg). */
  unitWeightG: decimalString.optional(),
  /** Portions in one item (price per portion). */
  portionsPerUnit: z.number().int().min(1).max(1000).optional(),
  notes: z.string().max(5000).optional(),
  /** Customer card options (TZ §6, M6). */
  card: z
    .object({
      template: z.enum(['classic', 'minimal', 'bold']),
      showPrice: z.boolean(),
      showIngredients: z.boolean(),
      showWeight: z.boolean(),
      weightText: z.string().max(60).optional(),
      description: z.string().max(300).optional(),
      /** Which price the card shows: per item (default), per kg or per portion. */
      pricePer: z.enum(['item', 'kg', 'portion']).optional(),
      /** Photo placement: fill and move/zoom, or the whole photo. */
      photo: z
        .object({
          fit: z.enum(['cover', 'contain']),
          x: z.number().min(0).max(100),
          y: z.number().min(0).max(100),
          zoom: z.number().min(0.5).max(4),
          /** Calm edge colour of the photo: fills the space beside a "whole photo". */
          bg: z
            .string()
            .regex(/^#[0-9a-f]{6}$/i)
            .optional(),
        })
        .optional(),
    })
    .optional(),
  /** Set when ingredient prices changed the cost; cleared when the person has seen it. */
  priceAlert: z
    .object({
      since: isoDate,
      /** Unit cost before the first unseen change (exact decimal string). */
      unitCostBefore: decimalString,
    })
    .optional(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

export const channelPresetSchema = z.enum(['direct', 'marketplace', 'delivery']);

export const channelRecordSchema = z.object({
  id,
  name: z.string().max(100),
  presetKey: channelPresetSchema.optional(),
  feePct: z.number().min(0).max(99),
  feeFixed: decimalString,
  createdAt: isoDate,
  updatedAt: isoDate,
});

export const settingsRecordSchema = z.object({
  id: z.literal('app'),
  currency: z.string().regex(/^[A-Z]{3}$/),
  locale: z.string().min(2).max(35),
  language: z.enum(SUPPORTED_LANGUAGES),
  unitSystem: z.enum(['metric', 'us', 'uk']),
  cupMl: decimalString,
  hourlyRate: decimalString,
  targetMarginPct: z.number().min(0).max(99),
  defaultHiddenTimePct: z.number().min(0).max(500),
  defaultUtilitiesPerBatch: decimalString,
  taxEnabled: z.boolean(),
  taxRatePct: z.number().min(0).max(100),
  pricesIncludeTax: z.boolean(),
  priceRounding: z.enum(['none', '0.5', '1', '.99']),
  theme: z.enum(['system', 'light', 'dark']),
  brand: z.object({
    name: z.string().max(100).optional(),
    logo: z.string().optional(), // data URL
    contact: z.string().max(200).optional(),
  }),
  /** Optional name for the greeting on Home ("Hi, Anna!"). */
  userName: z.string().max(40).optional(),
  onboardingDone: z.boolean(),
  /** First app start; used for the "time to first result" metric (TZ §6). */
  firstLaunchAt: isoDate.optional(),
  /** Product created during onboarding but not saved yet (replaced if onboarding restarts). */
  draftRecipeId: id.optional(),
  homeHintDismissed: z.boolean().optional(),
  /** How Home shows products: picture tiles (small / medium / large), a list or a table. */
  homeView: z.enum(['tiles', 'list', 'table']).optional(),
  homeTileSize: z.enum(['s', 'm', 'l']).optional(),
  /** The person's own tiles in "What do you make?" sections. */
  pickerItems: z.array(pickerItemSchema).max(300).optional(),
  /** Renamed / re-pictured / hidden built-in tiles, by template key. */
  pickerEdits: z.record(z.string(), pickerEditSchema).optional(),
  /** The person's own sections, their order (section keys) and hidden built-in sections. */
  pickerSections: z.array(pickerSectionSchema).max(60).optional(),
  pickerSectionOrder: z.array(z.string().max(40)).max(200).optional(),
  pickerHiddenSections: z.array(z.string().max(40)).max(60).optional(),
  /** Price-check reminder (local notification): off, every 2 or every 4 weeks. */
  reminderEvery: z.enum(['off', '2w', '4w']).optional(),
  /** The one-time "remind me to check prices?" card was answered. */
  reminderAsked: z.boolean().optional(),
  firstResultSeen: z.boolean().optional(),
  /** Products saved after seeing a result (for the one-time soft Pro offer, TZ §8 trigger 4). */
  resultsSaved: z.number().int().min(0).optional(),
  softOfferShown: z.boolean().optional(),
  analyticsConsent: z.enum(['unknown', 'granted', 'denied']),
  proEntitlement: z.object({
    active: z.boolean(),
    checkedAt: isoDate.optional(),
  }),
  updatedAt: isoDate,
});

export const photoBackupSchema = z.object({
  id,
  dataUrl: z.string().startsWith('data:image/'),
});

export type IngredientRecord = z.infer<typeof ingredientRecordSchema>;
export type RecipeRecord = z.infer<typeof recipeRecordSchema>;
export type RecipeLineRecord = z.infer<typeof recipeLineSchema>;
export type PackagingLineRecord = z.infer<typeof packagingLineSchema>;
export type ChannelRecord = z.infer<typeof channelRecordSchema>;
export type CardOptions = NonNullable<RecipeRecord['card']>;
export type ChannelPreset = z.infer<typeof channelPresetSchema>;
export type SettingsRecord = z.infer<typeof settingsRecordSchema>;
export type PricePointRecord = z.infer<typeof pricePointSchema>;

export interface PhotoRecord {
  /** Same id as the recipe. */
  id: string;
  blob: Blob;
}

export interface SnapshotRecord {
  seq?: number;
  createdAt: string;
  reason: 'migration' | 'import';
  fromVersion: number;
  data: Record<string, unknown[]>;
}
export type LookRecord = z.infer<typeof lookSchema>;
export type PickerItemRecord = z.infer<typeof pickerItemSchema>;
export type PickerEditRecord = z.infer<typeof pickerEditSchema>;
export type PickerSectionRecord = z.infer<typeof pickerSectionSchema>;
