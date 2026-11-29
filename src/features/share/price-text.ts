import type { TFunction } from 'i18next';
import type { CardOptions, RecipeRecord } from '../../data';
import { dec, portionPrices, roundMoney, type Dec } from '../../domain';
import { formatMoney } from '../../ui/format';

export type PricePer = NonNullable<CardOptions['pricePer']>;

/** Modes a product can show: per item always; per kg / per portion when weight / portions are set. */
export function pricePerModes(recipe: Pick<RecipeRecord, 'unitWeightG' | 'portionsPerUnit'>) {
  const modes: PricePer[] = ['item'];
  if (recipe.unitWeightG) modes.push('kg');
  if (recipe.portionsPerUnit) modes.push('portion');
  return modes;
}

/** Price as printed for customers: "1 020,00 грн", "850,00 грн / кг" or "85,00 грн / порція". */
export function customerPriceText(
  recipe: Pick<RecipeRecord, 'unitWeightG' | 'portionsPerUnit'>,
  price: Dec,
  mode: PricePer | undefined,
  currency: string,
  locale: string,
  t: TFunction,
): string {
  const per = portionPrices(
    price,
    recipe.unitWeightG ? dec(recipe.unitWeightG) : undefined,
    recipe.portionsPerUnit,
  );
  const money = (v: Dec) => formatMoney(roundMoney(v, currency), currency, locale);
  if (mode === 'kg' && per.perKg) return `${money(per.perKg)} / ${t('units.kg')}`;
  if (mode === 'portion' && per.perPortion) {
    return `${money(per.perPortion)} / ${t('card.portionShort')}`;
  }
  return money(price);
}
