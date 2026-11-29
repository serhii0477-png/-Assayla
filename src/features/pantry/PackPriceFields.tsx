import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { UNITS, type Unit } from '../../domain';
import { NumberField } from '../../ui/NumberField';

export interface PackPriceValue {
  qty: string;
  unit: Unit;
  price: string;
}

export interface PackPriceFieldsProps {
  value: PackPriceValue;
  onChange: (value: PackPriceValue) => void;
  currencySymbol: string;
  errors?: { qty?: string | undefined; price?: string | undefined };
  autoFocusPrice?: boolean;
}

/** "How much is the pack?" — package size + unit + price (TZ §6 quick price entry). */
export function PackPriceFields({
  value,
  onChange,
  currencySymbol,
  errors = {},
  autoFocusPrice = false,
}: PackPriceFieldsProps) {
  const { t } = useTranslation();
  const unitId = useId();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        <NumberField
          className="flex-1"
          label={t('pantry.pack.qty')}
          value={value.qty}
          onChange={(qty) => onChange({ ...value, qty })}
          error={errors.qty}
        />
        <div className="flex w-32 flex-col gap-1">
          <label htmlFor={unitId} className="text-sm font-medium text-muted">
            {t('pantry.pack.unit')}
          </label>
          <select
            id={unitId}
            value={value.unit}
            onChange={(e) => onChange({ ...value, unit: e.target.value as Unit })}
            className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
          >
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {t(`units.${u}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <NumberField
        label={t('pantry.pack.price')}
        value={value.price}
        onChange={(price) => onChange({ ...value, price })}
        suffix={currencySymbol}
        hint={t('pantry.pack.priceHint')}
        error={errors.price}
        autoFocus={autoFocusPrice}
        enterKeyHint="next"
      />
    </div>
  );
}
