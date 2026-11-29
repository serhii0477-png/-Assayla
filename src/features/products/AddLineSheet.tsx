import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDb, useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import {
  buildLexicon,
  ingredientDisplayName,
  libraryItem,
  newId,
  searchLibrary,
  toIngredient,
  type IngredientRecord,
  type RecipeLineRecord,
  type RecipeRecord,
} from '../../data';
import {
  UNITS,
  dec,
  ingredientLineCost,
  parseIngredientLine,
  parseUserNumber,
  type Unit,
} from '../../domain';
import { analytics } from '../../services/analytics';
import { haptic } from '../../services/native';
import { Button } from '../../ui/Button';
import { currencySymbol, formatMoney, formatQty } from '../../ui/format';
import { NumberField } from '../../ui/NumberField';
import { Sheet } from '../../ui/Sheet';
import { PackPriceFields, type PackPriceValue } from '../pantry/PackPriceFields';

export type LineTarget = 'lines' | 'packaging';

const NO_INGREDIENTS: IngredientRecord[] = [];

interface Resolved {
  qty: string;
  unit: Unit;
  /** Existing user ingredient. */
  existing?: IngredientRecord | undefined;
  /** Library item to create from. */
  seedKey?: string | undefined;
  /** Name for a brand-new ingredient. */
  newName?: string | undefined;
}

/**
 * Add a line by typing "300 г борошна" / "2 cups sugar" (TZ §7 feature 4): the parser runs
 * locally, the recognised line is shown as "300 g · Flour · 0.60", and a missing ingredient asks
 * only for its pack price. Unreadable text falls back to a small manual form — never an error.
 */
export function AddLineSheet({
  recipe,
  target,
  open,
  onClose,
}: {
  recipe: RecipeRecord;
  target: LineTarget;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const lang = useLanguage();
  const locale = useLocale();
  const settings = useSettings();
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db], NO_INGREDIENTS);
  const textId = useId();
  const unitId = useId();

  const [text, setText] = useState('');
  const [manual, setManual] = useState<{ qty: string; unit: Unit; name: string }>({
    qty: '',
    unit: target === 'packaging' ? 'pcs' : 'g',
    name: '',
  });
  const [pack, setPack] = useState<PackPriceValue | undefined>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const lexicon = useMemo(() => buildLexicon(ingredients, lang), [ingredients, lang]);
  const parsed = useMemo(
    () => (text.trim() ? parseIngredientLine(text, lexicon) : null),
    [text, lexicon],
  );
  const unreadable = text.trim() !== '' && !parsed;

  const resolved: Resolved | undefined = useMemo(() => {
    if (parsed) {
      const matchId = parsed.match?.id;
      const existing = matchId ? ingredients.find((i) => i.id === matchId) : undefined;
      const seedKey = matchId?.startsWith('lib:') ? matchId.slice(4) : undefined;
      return {
        qty: parsed.qty.toString(),
        unit: parsed.unit,
        existing,
        seedKey,
        newName: existing || seedKey ? undefined : parsed.name,
      };
    }
    if (unreadable && manual.name.trim() && parseUserNumber(manual.qty)) {
      const lower = manual.name.trim().toLowerCase();
      const existing = ingredients.find(
        (i) =>
          ingredientDisplayName(i, lang).toLowerCase() === lower || i.name.toLowerCase() === lower,
      );
      return {
        qty: parseUserNumber(manual.qty)?.toString() ?? '0',
        unit: manual.unit,
        existing,
        newName: existing ? undefined : manual.name.trim(),
      };
    }
    return undefined;
  }, [parsed, unreadable, manual, ingredients, lang]);

  const needsPrice =
    resolved && (!resolved.existing || resolved.existing.purchasePrice === undefined);
  const displayName = resolved
    ? resolved.existing
      ? ingredientDisplayName(resolved.existing, lang)
      : resolved.seedKey
        ? (libraryItem(resolved.seedKey)?.names[lang] ?? '')
        : (resolved.newName ?? '')
    : '';

  // Default pack for the price fields: the ingredient's own, the library pack, or the typed unit.
  const defaultPack: PackPriceValue | undefined = resolved
    ? resolved.existing
      ? {
          qty: resolved.existing.purchaseQty,
          unit: resolved.existing.purchaseUnit,
          price: '',
        }
      : resolved.seedKey && libraryItem(resolved.seedKey)
        ? {
            qty: libraryItem(resolved.seedKey)?.pack.qty ?? '1',
            unit: libraryItem(resolved.seedKey)?.pack.unit ?? resolved.unit,
            price: '',
          }
        : {
            qty: '',
            unit:
              resolved.unit === 'cup' || resolved.unit === 'tbsp' || resolved.unit === 'tsp'
                ? 'g'
                : resolved.unit,
            price: '',
          }
    : undefined;
  const packValue = pack ?? defaultPack;

  const preview = useMemo(() => {
    if (!resolved || !settings) return undefined;
    const base = resolved.existing ? toIngredient(resolved.existing) : undefined;
    const price = packValue?.price ? parseUserNumber(packValue.price) : undefined;
    const packQty = packValue?.qty ? parseUserNumber(packValue.qty) : undefined;
    const lib = libraryItem(resolved.seedKey ?? resolved.existing?.seedKey);
    const ing = {
      id: 'preview',
      name: displayName,
      kind: 'food' as const,
      purchaseQty: packQty ?? base?.purchaseQty ?? dec(1),
      purchaseUnit: packValue?.unit ?? base?.purchaseUnit ?? resolved.unit,
      purchasePrice: price ?? base?.purchasePrice,
      densityGPerMl:
        base?.densityGPerMl ?? (lib?.densityGPerMl ? dec(lib.densityGPerMl) : undefined),
      gramsPerPiece:
        base?.gramsPerPiece ?? (lib?.gramsPerPiece ? dec(lib.gramsPerPiece) : undefined),
      wastePct: base?.wastePct ?? 0,
      priceHistory: [],
      updatedAt: '',
    };
    return ingredientLineCost(
      { qty: dec(resolved.qty), unit: resolved.unit },
      ing,
      dec(settings.cupMl),
    );
  }, [resolved, packValue, settings, displayName]);

  const suggestions = useMemo(() => {
    const q = (parsed?.name ?? text).trim();
    if (q.length < 2 || parsed?.match) return [];
    return searchLibrary(q, lang, 5);
  }, [parsed, text, lang]);

  function reset() {
    setText('');
    setManual({ qty: '', unit: target === 'packaging' ? 'pcs' : 'g', name: '' });
    setPack(undefined);
    setError(undefined);
  }

  async function add() {
    if (!resolved || !settings || busy) return;
    const price = packValue?.price.trim() ? parseUserNumber(packValue.price) : undefined;
    const packQty = packValue?.qty.trim() ? parseUserNumber(packValue.qty) : undefined;
    if (packValue?.price.trim() && (!price || price.lt(0))) {
      setError(t('errors.number'));
      return;
    }
    setBusy(true);
    try {
      let ingredientId = resolved.existing?.id;
      const priceFields =
        price && packQty && packQty.gt(0) && packValue
          ? {
              purchasePrice: price.toString(),
              purchaseQty: packQty.toString(),
              purchaseUnit: packValue.unit,
            }
          : undefined;
      if (resolved.existing) {
        if (priceFields && resolved.existing.purchasePrice === undefined) {
          await repos.ingredients.update(resolved.existing.id, priceFields);
        }
      } else if (resolved.seedKey) {
        const created = await repos.ingredients.createFromLibrary(resolved.seedKey, lang);
        ingredientId = created.id;
        if (priceFields) await repos.ingredients.update(created.id, priceFields);
      } else if (resolved.newName) {
        const created = await repos.ingredients.create({
          name: resolved.newName,
          kind: target === 'packaging' ? 'packaging' : recipe.kind,
          purchaseQty: priceFields?.purchaseQty ?? '1',
          purchaseUnit: priceFields?.purchaseUnit ?? packValue?.unit ?? resolved.unit,
          purchasePrice: priceFields?.purchasePrice,
        });
        ingredientId = created.id;
      }
      if (!ingredientId) return;
      if (priceFields) analytics.track({ name: 'ingredient_price_updated' });
      const line: RecipeLineRecord = {
        id: newId(),
        kind: 'ingredient',
        refId: ingredientId,
        qty: resolved.qty,
        unit: resolved.unit,
      };
      if (target === 'lines')
        await repos.recipes.update(recipe.id, { lines: [...recipe.lines, line] });
      else
        await repos.recipes.update(recipe.id, {
          packaging: [...recipe.packaging, line],
        });
      haptic();
      reset();
    } finally {
      setBusy(false);
    }
  }

  if (!settings) return null;
  const symbol = currencySymbol(settings.currency, locale);

  return (
    <Sheet
      open={open}
      title={target === 'lines' ? t('editor.add.title') : t('editor.add.packagingTitle')}
      onClose={() => {
        reset();
        onClose();
      }}
      closeLabel={t('common.done')}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor={textId} className="text-sm font-medium text-muted">
            {t('editor.add.label')}
          </label>
          <input
            id={textId}
            autoFocus
            autoComplete="off"
            enterKeyHint="done"
            placeholder={
              target === 'lines'
                ? t('editor.add.placeholder')
                : t('editor.add.packagingPlaceholder')
            }
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPack(undefined);
              setError(undefined);
            }}
            className="min-h-12 rounded-xl border border-border bg-surface px-3 text-lg"
          />
          <p className="text-sm text-muted">{t('editor.add.hint')}</p>
        </div>

        {suggestions.length ? (
          <ul className="flex flex-wrap gap-2" aria-label={t('editor.add.suggestions')}>
            {suggestions.map((s) => (
              <li key={s.seedKey}>
                <button
                  type="button"
                  className="min-h-10 rounded-full border border-border px-3 text-sm"
                  onClick={() => {
                    const amount = parsed
                      ? `${formatQty(parsed.qty, locale)} ${t(`units.${parsed.unit}`)} `
                      : '';
                    setText(`${amount}${s.names[lang]}`);
                  }}
                >
                  {s.names[lang]}
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {unreadable ? (
          <div className="flex flex-col gap-3 rounded-card bg-surface-2 p-3">
            <p className="text-sm">{t('editor.add.manual')}</p>
            <div className="flex items-end gap-2">
              <NumberField
                className="flex-1"
                label={t('editor.add.qty')}
                value={manual.qty}
                onChange={(qty) => setManual({ ...manual, qty })}
              />
              <div className="flex w-32 flex-col gap-1">
                <label htmlFor={unitId} className="text-sm font-medium text-muted">
                  {t('pantry.pack.unit')}
                </label>
                <select
                  id={unitId}
                  value={manual.unit}
                  onChange={(e) => setManual({ ...manual, unit: e.target.value as Unit })}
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
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-muted">{t('editor.add.name')}</span>
              <input
                value={manual.name}
                onChange={(e) => setManual({ ...manual, name: e.target.value })}
                className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
              />
            </label>
          </div>
        ) : null}

        {resolved ? (
          <div className="flex flex-col gap-3">
            <p
              className="rounded-card bg-accent-soft p-3 font-semibold tabular-nums"
              data-testid="recognized-line"
            >
              {[
                `${formatQty(dec(resolved.qty), locale)} ${t(`units.${resolved.unit}`)}`,
                displayName,
                preview?.ok ? formatMoney(preview.cost, settings.currency, locale) : '?',
              ].join(' · ')}
            </p>
            {resolved.seedKey || resolved.newName ? (
              <p className="text-sm text-muted">{t('editor.add.newIngredient')}</p>
            ) : null}
            {preview && !preview.ok && preview.issue.code !== 'missing_price' ? (
              <p className="text-sm text-caution">
                {t(`issues.${preview.issue.code}`, { name: displayName })}
              </p>
            ) : null}
            {needsPrice && packValue ? (
              <PackPriceFields
                value={packValue}
                onChange={setPack}
                currencySymbol={symbol}
                errors={{ price: error }}
              />
            ) : null}
          </div>
        ) : null}

        <Button type="submit" block disabled={!resolved || busy}>
          {t('editor.add.submit')}
        </Button>
      </form>
    </Sheet>
  );
}
