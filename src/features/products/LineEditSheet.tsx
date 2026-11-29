import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDb, useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import {
  clearPriceAlerts,
  ingredientDisplayName,
  updateIngredientsWithImpact,
  type RecipeLineRecord,
  type RecipeRecord,
} from '../../data';
import { UNITS, parseUserNumber, type Unit } from '../../domain';
import { analytics } from '../../services/analytics';
import { AutosaveNumber } from '../../ui/AutosaveFields';
import { Button } from '../../ui/Button';
import { currencySymbol } from '../../ui/format';
import { NumberField } from '../../ui/NumberField';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toast';
import type { LineTarget } from './AddLineSheet';

/** Edit one line: quantity/unit, its ingredient's pack price and losses, or remove it (with Undo). */
export function LineEditSheet({
  recipe,
  target,
  line,
  onClose,
}: {
  recipe: RecipeRecord;
  target: LineTarget;
  line: RecipeLineRecord | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const lang = useLanguage();
  const locale = useLocale();
  const settings = useSettings();
  const refId = line && line.kind !== 'custom' ? line.refId : undefined;
  const recipes = useLiveQuery(() => db.recipes.toArray(), [db]);
  const ingredient = useLiveQuery(
    () => (refId ? db.ingredients.get(refId) : undefined),
    [db, refId],
  );

  if (!line || !settings) return null;
  const list = target === 'lines' ? recipe.lines : recipe.packaging;
  const symbol = currencySymbol(settings.currency, locale);

  async function saveLine(next: RecipeLineRecord) {
    const updated = list.map((l) => (l.id === next.id ? next : l));
    if (target === 'lines') await repos.recipes.update(recipe.id, { lines: updated });
    else await repos.recipes.update(recipe.id, { packaging: updated as RecipeRecord['packaging'] });
  }

  async function remove() {
    if (!line) return;
    const before = list;
    const updated = list.filter((l) => l.id !== line.id);
    const patch = (lines: RecipeLineRecord[]) =>
      target === 'lines'
        ? repos.recipes.update(recipe.id, { lines })
        : repos.recipes.update(recipe.id, { packaging: lines as RecipeRecord['packaging'] });
    await patch(updated);
    onClose();
    showToast({
      message: t('editor.line.removed'),
      actionLabel: t('common.undo'),
      onAction: () => void patch(before),
    });
  }

  const subName =
    line.kind === 'subrecipe' ? recipes?.find((r) => r.id === line.refId)?.name : undefined;
  const title =
    line.kind === 'custom'
      ? line.label
      : line.kind === 'subrecipe'
        ? t('editor.sub.lineName', { name: subName ?? '?' })
        : ingredient
          ? ingredientDisplayName(ingredient, lang)
          : t('editor.line.missing');

  return (
    <Sheet open title={title} onClose={onClose} closeLabel={t('common.done')}>
      {line.kind === 'custom' ? (
        <CustomLineFields
          key={line.id + line.cost}
          label={line.label}
          cost={line.cost}
          symbol={symbol}
          perUnit={target === 'packaging'}
          onSave={(label, cost) => void saveLine({ ...line, label, cost })}
        />
      ) : (
        <>
          <QtyUnitFields
            key={line.id + line.qty + line.unit}
            qty={line.qty}
            unit={line.unit}
            onSave={(qty, unit) => void saveLine({ ...line, qty, unit })}
          />
          {ingredient ? (
            <div className="flex flex-col gap-4 rounded-card bg-surface-2 p-3">
              <p className="text-sm text-muted">{t('editor.line.ingredientNote')}</p>
              <AutosaveNumber
                key={`price-${ingredient.purchasePrice ?? ''}`}
                label={t('editor.line.packPrice', {
                  qty: ingredient.purchaseQty,
                  unit: t(`units.${ingredient.purchaseUnit}`),
                })}
                initial={ingredient.purchasePrice ?? ''}
                allowEmpty
                suffix={symbol}
                onSave={(v) => {
                  // Other products using this ingredient get a "prices changed" mark;
                  // this one doesn't — the person is looking at it.
                  void updateIngredientsWithImpact(db, [
                    { id: ingredient.id, patch: { purchasePrice: v?.toString() } },
                  ]).then(() => clearPriceAlerts(db, [recipe.id]));
                  analytics.track({ name: 'ingredient_price_updated' });
                }}
              />
              <AutosaveNumber
                key={`waste-${ingredient.wastePct}`}
                label={t('editor.line.waste')}
                hint={t('editor.line.wasteHint')}
                initial={String(ingredient.wastePct)}
                suffix="%"
                max={90}
                onSave={(v) =>
                  void repos.ingredients.update(ingredient.id, { wastePct: v?.toNumber() ?? 0 })
                }
              />
            </div>
          ) : null}
        </>
      )}
      <Button variant="ghost" block onClick={() => void remove()}>
        {t('editor.line.remove')}
      </Button>
    </Sheet>
  );
}

function QtyUnitFields({
  qty,
  unit,
  onSave,
}: {
  qty: string;
  unit: Unit;
  onSave: (qty: string, unit: Unit) => void;
}) {
  const { t } = useTranslation();
  const unitId = useId();
  const [text, setText] = useState(qty);
  const [error, setError] = useState<string>();
  const commit = (nextUnit: Unit) => {
    const v = parseUserNumber(text);
    if (!v || v.lt(0)) {
      setError(t('errors.number'));
      return;
    }
    setError(undefined);
    if (v.toString() !== qty || nextUnit !== unit) onSave(v.toString(), nextUnit);
  };
  return (
    <div className="flex items-end gap-2">
      <NumberField
        className="flex-1"
        label={t('editor.add.qty')}
        value={text}
        onChange={setText}
        error={error}
        onBlur={() => commit(unit)}
      />
      <div className="flex w-32 flex-col gap-1">
        <label htmlFor={unitId} className="text-sm font-medium text-muted">
          {t('pantry.pack.unit')}
        </label>
        <select
          id={unitId}
          value={unit}
          onChange={(e) => commit(e.target.value as Unit)}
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
  );
}

function CustomLineFields({
  label,
  cost,
  symbol,
  perUnit,
  onSave,
}: {
  label: string;
  cost: string;
  symbol: string;
  perUnit: boolean;
  onSave: (label: string, cost: string) => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(label);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-muted">{t('editor.custom.label')}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && name !== label && onSave(name.trim(), cost)}
          className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
        />
      </label>
      <AutosaveNumber
        label={perUnit ? t('editor.custom.costPerUnit') : t('editor.custom.costPerBatch')}
        initial={cost}
        suffix={symbol}
        onSave={(v) => v && onSave(name.trim() || label, v.toString())}
      />
    </div>
  );
}
