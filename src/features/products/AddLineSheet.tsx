import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Mic, Minus } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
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
  parseRecipeText,
  parseUserNumber,
  splitRecipeLines,
  type RecipeTextLine,
  type Unit,
} from '../../domain';
import { analytics } from '../../services/analytics';
import { haptic } from '../../services/native';
import { listenOnce, speechAvailable } from '../../services/speech';
import { Button } from '../../ui/Button';
import { currencySymbol, formatMoney, formatQty } from '../../ui/format';
import { NumberField } from '../../ui/NumberField';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toast';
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
  // Voice input (Android speech recognition); hidden where it isn't available.
  const [canSpeak, setCanSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  useEffect(() => {
    let alive = true;
    void speechAvailable().then((ok) => {
      if (alive) setCanSpeak(ok);
    });
    return () => {
      alive = false;
    };
  }, []);
  async function dictate() {
    setListening(true);
    try {
      const spoken = await listenOnce(lang, t('editor.add.label'));
      if (spoken) {
        // Each dictation adds a line, so a whole recipe can be spoken item by item.
        setText((prev) => (prev.trim() ? `${prev.replace(/\s+$/, '')}\n${spoken}` : spoken));
        setPack(undefined);
        setError(undefined);
      }
    } catch {
      showToast({ message: t('editor.add.voiceFailed') });
    } finally {
      setListening(false);
    }
  }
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
  // Several lines (a recipe pasted from notes or a message) → add them all at once.
  const batch = useMemo(
    () =>
      target === 'lines' && splitRecipeLines(text).length > 1
        ? parseRecipeText(text, lexicon)
        : null,
    [text, lexicon, target],
  );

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

  /**
   * Adds every recognised line of a pasted recipe in one save. Library items and new names are
   * created once even if they appear twice (e.g. sugar in the dough and in the cream); prices are
   * asked later (quick prices, or "no price" in the editor).
   */
  async function addMany(lines: RecipeTextLine[]) {
    if (!settings || busy) return;
    setBusy(true);
    try {
      const created = new Map<string, string>();
      const newLines: RecipeLineRecord[] = [];
      for (const { parsed: p } of lines) {
        if (!p) continue;
        const matchId = p.match?.id;
        let ingredientId: string;
        if (matchId && !matchId.startsWith('lib:')) {
          ingredientId = matchId;
        } else if (matchId) {
          const seedKey = matchId.slice(4);
          ingredientId =
            created.get(seedKey) ?? (await repos.ingredients.createFromLibrary(seedKey, lang)).id;
          created.set(seedKey, ingredientId);
        } else {
          const key = p.name.toLowerCase();
          const existing = ingredients.find(
            (i) =>
              ingredientDisplayName(i, lang).toLowerCase() === key || i.name.toLowerCase() === key,
          );
          ingredientId =
            existing?.id ??
            created.get(key) ??
            (
              await repos.ingredients.create({
                name: p.name,
                kind: recipe.kind,
                purchaseQty: '1',
                purchaseUnit:
                  p.unit === 'cup' || p.unit === 'tbsp' || p.unit === 'tsp' ? 'g' : p.unit,
              })
            ).id;
          created.set(key, ingredientId);
        }
        newLines.push({
          id: newId(),
          kind: 'ingredient',
          refId: ingredientId,
          qty: p.qty.toString(),
          unit: p.unit,
        });
      }
      await repos.recipes.update(recipe.id, { lines: [...recipe.lines, ...newLines] });
      haptic();
      reset();
      onClose();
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
          {/* A textarea, so a whole pasted recipe keeps its line breaks. Enter still adds. */}
          <div className="flex items-start gap-2">
            <textarea
              id={textId}
              autoFocus
              autoComplete="off"
              enterKeyHint="done"
              rows={batch ? Math.min(batch.length, 8) : 1}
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
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !batch) {
                  e.preventDefault();
                  void add();
                }
              }}
              className="min-h-12 min-w-0 flex-1 resize-none rounded-xl border border-border bg-surface px-3 py-2.5 text-lg"
            />
            {canSpeak ? (
              <button
                type="button"
                onClick={() => void dictate()}
                disabled={listening}
                aria-label={t('editor.add.voice')}
                title={t('editor.add.voice')}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow-card disabled:opacity-60"
              >
                <Mic aria-hidden="true" size={22} />
              </button>
            ) : null}
          </div>
          <p className="text-sm text-muted">
            {t('editor.add.hint')} {target === 'lines' ? t('editor.add.pasteHint') : null}
          </p>
        </div>

        {batch ? (
          <BatchPreview
            lines={batch}
            ingredients={ingredients}
            busy={busy}
            onAdd={() => void addMany(batch)}
          />
        ) : null}

        {!batch && suggestions.length ? (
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

        {!batch && unreadable ? (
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

        {!batch && resolved ? (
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

        {!batch ? (
          <Button type="submit" block disabled={!resolved || busy}>
            {t('editor.add.submit')}
          </Button>
        ) : null}
      </form>
    </Sheet>
  );
}

/** Pasted recipe: what will be added and which lines are skipped (headings, "a pinch of salt"). */
function BatchPreview({
  lines,
  ingredients,
  busy,
  onAdd,
}: {
  lines: RecipeTextLine[];
  ingredients: readonly IngredientRecord[];
  busy: boolean;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const locale = useLocale();
  const ok = lines.filter((l) => l.parsed);
  const skipped = lines.length - ok.length;
  const nameOf = (l: RecipeTextLine): string => {
    const id = l.parsed?.match?.id;
    if (id?.startsWith('lib:'))
      return libraryItem(id.slice(4))?.names[lang] ?? l.parsed?.name ?? '';
    const ing = id ? ingredients.find((i) => i.id === id) : undefined;
    return ing ? ingredientDisplayName(ing, lang) : (l.parsed?.name ?? '');
  };
  return (
    <div className="flex flex-col gap-3" data-testid="batch-preview">
      <p className="font-bold">{t('editor.add.batchTitle', { count: ok.length })}</p>
      <ul className="flex flex-col gap-1 rounded-card bg-accent-soft p-3">
        {lines.map((l, i) => (
          <li key={`${i}-${l.text}`} className="flex gap-2 tabular-nums">
            {l.parsed ? (
              <>
                <Check aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-good" />
                <span>
                  {formatQty(l.parsed.qty, locale)} {t(`units.${l.parsed.unit}`)} · {nameOf(l)}
                </span>
              </>
            ) : (
              <>
                <Minus aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-muted" />
                <span className="text-muted">
                  {l.text} — {t('editor.add.skipped')}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      {skipped ? (
        <p className="text-sm text-muted">{t('editor.add.batchSkipped', { count: skipped })}</p>
      ) : null}
      <Button block disabled={busy || ok.length === 0} onClick={onAdd}>
        {t('editor.add.submitMany', { count: ok.length })}
      </Button>
    </div>
  );
}
