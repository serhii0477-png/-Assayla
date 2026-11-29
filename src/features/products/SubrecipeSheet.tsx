import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDb, useRepos } from '../../app/hooks';
import { newId, toRecipe, type RecipeRecord } from '../../data';
import {
  UNITS,
  dimensionOf,
  findCycle,
  parseUserNumber,
  type Recipe,
  type Unit,
} from '../../domain';
import { Button } from '../../ui/Button';
import { NumberField } from '../../ui/NumberField';
import { Sheet } from '../../ui/Sheet';

/**
 * Add another product as a part of this one (Pro, TZ §8): e.g. 200 g of cream in a cake.
 * Products that would create a cycle are not offered.
 */
export function SubrecipeSheet({
  recipe,
  open,
  onClose,
}: {
  recipe: RecipeRecord;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const unitId = useId();
  const all = useLiveQuery(() => db.recipes.toArray(), [db]);
  const [pickedId, setPickedId] = useState<string>();
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState<Unit>('pcs');
  const [error, setError] = useState<string>();

  const candidates = useMemo(() => {
    if (!all) return [];
    const map = new Map<string, Recipe>(all.map((r) => [r.id, toRecipe(r)]));
    return all.filter((r) => r.id !== recipe.id && !findCycle(recipe.id, r.id, map));
  }, [all, recipe.id]);
  const picked = candidates.find((r) => r.id === pickedId);

  async function add() {
    if (!picked) return;
    const value = parseUserNumber(qty);
    if (!value || value.lte(0)) {
      setError(t('errors.positive'));
      return;
    }
    await repos.recipes.update(recipe.id, {
      lines: [
        ...recipe.lines,
        { id: newId(), kind: 'subrecipe', refId: picked.id, qty: value.toString(), unit },
      ],
    });
    setPickedId(undefined);
    setQty('1');
    onClose();
  }

  return (
    <Sheet
      open={open}
      title={t('editor.sub.title')}
      onClose={onClose}
      closeLabel={t('common.cancel')}
    >
      <p className="text-sm text-muted">{t('editor.sub.hint')}</p>
      {candidates.length === 0 ? (
        <p className="text-muted">{t('editor.sub.none')}</p>
      ) : (
        <fieldset className="flex flex-col gap-1">
          <legend className="sr-only">{t('editor.sub.title')}</legend>
          {candidates.map((r) => (
            <label key={r.id} className="flex min-h-12 items-center gap-3">
              <input
                type="radio"
                name="subrecipe"
                checked={pickedId === r.id}
                onChange={() => {
                  setPickedId(r.id);
                  setUnit(r.yieldUnit);
                }}
                className="h-5 w-5 accent-[var(--accent)]"
              />
              <span className="flex-1 break-words">
                {r.name}
                <span className="block text-sm text-muted">
                  {t('editor.sub.batch', { qty: r.yieldQty, unit: t(`units.${r.yieldUnit}`) })}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {picked ? (
        <div className="flex items-end gap-2">
          <NumberField
            className="flex-1"
            label={t('editor.add.qty')}
            value={qty}
            onChange={setQty}
            error={error}
          />
          <div className="flex w-32 flex-col gap-1">
            <label htmlFor={unitId} className="text-sm font-medium text-muted">
              {t('pantry.pack.unit')}
            </label>
            <select
              id={unitId}
              value={unit}
              onChange={(e) => setUnit(e.target.value as Unit)}
              className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
            >
              {UNITS.filter((u) => dimensionOf(u) === dimensionOf(picked.yieldUnit)).map((u) => (
                <option key={u} value={u}>
                  {t(`units.${u}`)}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}
      <Button block disabled={!picked} onClick={() => void add()}>
        {t('editor.add.submit')}
      </Button>
    </Sheet>
  );
}
