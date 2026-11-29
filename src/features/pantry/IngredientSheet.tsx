import { useLiveQuery } from 'dexie-react-hooks';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { LineChart } from 'lucide-react';
import { useDb, useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import { openPaywall, useIsPro } from '../../app/pro';
import {
  ingredientDisplayName,
  libraryItem,
  updateIngredientsWithImpact,
  type IngredientPatch,
  type IngredientRecord,
} from '../../data';
import {
  UNITS,
  cupGramsFromDensity,
  dec,
  densityFromCupGrams,
  pricePerBasis,
  type ImpactRow,
  type Unit,
} from '../../domain';
import { analytics } from '../../services/analytics';
import { haptic } from '../../services/native';
import { AutosaveNumber, AutosaveText } from '../../ui/AutosaveFields';
import { Button } from '../../ui/Button';
import { currencySymbol, formatMoney, formatQty } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toast';
import { PriceHistory } from './PriceHistory';

/**
 * Edit an ingredient (autosave): pack and price (→ impact sheet), losses, how much a cup / one
 * piece weighs (TZ §5: one plain question, library value offered), price history, delete.
 */
export function IngredientSheet({
  ingredient,
  onClose,
  onImpact,
}: {
  ingredient: IngredientRecord | undefined;
  onClose: () => void;
  onImpact: (rows: ImpactRow[]) => void;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const lang = useLanguage();
  const locale = useLocale();
  const settings = useSettings();
  const unitId = useId();
  const isPro = useIsPro();
  const usage = useLiveQuery(
    () => (ingredient ? repos.ingredients.usage(ingredient.id) : []),
    [db, ingredient?.id],
  );

  if (!ingredient || !settings) return null;
  const ing = ingredient;
  const cupMl = dec(settings.cupMl);
  const symbol = currencySymbol(settings.currency, locale);
  const lib = libraryItem(ing.seedKey);

  async function save(patch: IngredientPatch) {
    const priceChange =
      'purchasePrice' in patch || 'purchaseQty' in patch || 'purchaseUnit' in patch;
    const rows = await updateIngredientsWithImpact(db, [{ id: ing.id, patch }]);
    if (priceChange) {
      analytics.track({ name: 'ingredient_price_updated' });
      haptic();
    }
    if (rows.length) onImpact(rows);
  }

  async function remove() {
    const removed = await repos.ingredients.remove(ing.id);
    onClose();
    if (removed) {
      showToast({
        message: t('pantry.deleted', { name: ingredientDisplayName(removed, lang) }),
        actionLabel: t('common.undo'),
        onAction: () => void repos.ingredients.restore(removed),
      });
    }
  }

  const perBasis = pricePerBasis(
    ing.purchasePrice ? dec(ing.purchasePrice) : undefined,
    dec(ing.purchaseQty),
    ing.purchaseUnit,
    cupMl,
  );
  const cupGrams = ing.densityGPerMl
    ? cupGramsFromDensity(dec(ing.densityGPerMl), cupMl)
    : undefined;
  const libCupGrams = lib?.densityGPerMl
    ? cupGramsFromDensity(dec(lib.densityGPerMl), cupMl)
    : undefined;

  return (
    <Sheet
      open
      title={ingredientDisplayName(ing, lang)}
      onClose={onClose}
      closeLabel={t('common.done')}
    >
      <AutosaveText
        key={`name-${ing.name}`}
        label={t('editor.add.name')}
        initial={ingredientDisplayName(ing, lang)}
        onSave={(name) => void save({ name })}
      />

      <div className="flex items-end gap-2">
        <div className="flex-1">
          <AutosaveNumber
            key={`qty-${ing.purchaseQty}`}
            label={t('pantry.pack.qty')}
            initial={ing.purchaseQty}
            min={0.000001}
            onSave={(v) => v && void save({ purchaseQty: v.toString() })}
          />
        </div>
        <div className="flex w-32 flex-col gap-1 pb-0.5">
          <label htmlFor={unitId} className="text-sm font-medium text-muted">
            {t('pantry.pack.unit')}
          </label>
          <select
            id={unitId}
            value={ing.purchaseUnit}
            onChange={(e) => void save({ purchaseUnit: e.target.value as Unit })}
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
      <AutosaveNumber
        key={`price-${ing.purchasePrice ?? ''}`}
        label={t('pantry.pack.price')}
        hint={
          perBasis
            ? t('pantry.perBasis', {
                price: formatMoney(perBasis.value, settings.currency, locale),
                basis: t(`pantry.basis.${perBasis.basis}`),
              })
            : t('pantry.pack.priceHint')
        }
        initial={ing.purchasePrice ?? ''}
        allowEmpty
        suffix={symbol}
        onSave={(v) => void save({ purchasePrice: v?.toString() })}
      />

      <AutosaveNumber
        key={`waste-${ing.wastePct}`}
        label={t('editor.line.waste')}
        hint={t('editor.line.wasteHint')}
        initial={String(ing.wastePct)}
        suffix="%"
        max={90}
        onSave={(v) => void save({ wastePct: v?.toNumber() ?? 0 })}
      />

      <div className="flex flex-col gap-3 rounded-card bg-surface-2 p-3">
        <p className="text-sm text-muted">{t('pantry.weights.hint')}</p>
        <AutosaveNumber
          key={`cup-${ing.densityGPerMl ?? ''}-${settings.cupMl}`}
          label={t('pantry.weights.cup', { ml: settings.cupMl })}
          initial={cupGrams ? cupGrams.toDecimalPlaces(1).toString() : ''}
          placeholder={libCupGrams ? libCupGrams.toDecimalPlaces(0).toString() : undefined}
          allowEmpty
          suffix={t('units.g')}
          hint={
            libCupGrams
              ? t('pantry.weights.library', {
                  value: formatQty(libCupGrams.toDecimalPlaces(0), locale),
                })
              : undefined
          }
          onSave={(v) =>
            void save({
              densityGPerMl: v
                ? densityFromCupGrams(v, cupMl).toDecimalPlaces(6).toString()
                : undefined,
            })
          }
        />
        <AutosaveNumber
          key={`piece-${ing.gramsPerPiece ?? ''}`}
          label={t('pantry.weights.piece')}
          initial={ing.gramsPerPiece ?? ''}
          placeholder={lib?.gramsPerPiece}
          allowEmpty
          suffix={t('units.g')}
          hint={
            lib?.gramsPerPiece
              ? t('pantry.weights.library', { value: lib.gramsPerPiece })
              : undefined
          }
          onSave={(v) => void save({ gramsPerPiece: v?.toString() })}
        />
      </div>

      {isPro ? (
        <PriceHistory ingredient={ing} />
      ) : ing.priceHistory.length > 0 ? (
        <button
          type="button"
          onClick={() => openPaywall('price_history')}
          className="flex min-h-12 items-center gap-2 self-start font-semibold text-accent"
        >
          <LineChart aria-hidden="true" size={20} />
          {t('pantry.history.pro')}
        </button>
      ) : null}

      <p className="text-sm text-muted">
        {usage?.length
          ? t('pantry.usedIn', { count: usage.length, names: usage.map((r) => r.name).join(', ') })
          : t('pantry.unused')}
      </p>
      <Button variant="ghost" block onClick={() => void remove()}>
        {t('pantry.delete')}
      </Button>
    </Sheet>
  );
}
