import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCalcContext, useDb, useLanguage, useLocale, useSettings } from '../../app/hooks';
import { ingredientDisplayName, type RecipeRecord } from '../../data';
import { dec, parseUserNumber, shoppingList } from '../../domain';
import { Button } from '../../ui/Button';
import { formatMoney, formatQty } from '../../ui/format';
import { NumberField } from '../../ui/NumberField';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toast';

/** "Make ×N" + shopping list, copied or shared as text (TZ §7 feature 6). */
export function ScaleSheet({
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
  const ctx = useCalcContext();
  const lang = useLanguage();
  const locale = useLocale();
  const settings = useSettings();
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]) ?? [];
  const [factorText, setFactorText] = useState('2');
  const factor = parseUserNumber(factorText);
  const valid = factor && factor.gt(0) && factor.lte(100);

  const list = useMemo(
    () => (ctx && valid ? shoppingList(recipe.id, ctx, factor) : undefined),
    [ctx, recipe.id, valid, factor],
  );

  if (!settings) return null;
  const money = (v: ReturnType<typeof dec>) => formatMoney(v, settings.currency, locale);
  const nameOf = (id: string) => {
    const ing = ingredients.find((i) => i.id === id);
    return ing ? ingredientDisplayName(ing, lang) : '?';
  };

  const lines =
    list?.items.map((i) => {
      const qty = `${formatQty(i.qty, locale)} ${t(`units.${i.unit}`)}`;
      const packs = i.packs ? ` (${t('editor.scale.packs', { count: i.packs.toNumber() })})` : '';
      const cost = i.cost ? ` — ${money(i.cost)}` : '';
      return { key: i.ingredientId, text: `${nameOf(i.ingredientId)}: ${qty}${packs}${cost}` };
    }) ?? [];
  const extras =
    list?.extras.map((e, n) => ({ key: `x${n}`, text: `${e.label} — ${money(e.cost)}` })) ?? [];

  function asText(): string {
    if (!list) return '';
    return [
      t('editor.scale.textTitle', {
        name: recipe.name,
        factor: formatQty(list.factor, locale),
        units: formatQty(
          recipe.yieldQty ? dec(recipe.yieldQty).times(list.factor) : dec(0),
          locale,
        ),
        unit: t(`units.${recipe.yieldUnit}`),
      }),
      ...lines.map((l) => `• ${l.text}`),
      ...extras.map((l) => `• ${l.text}`),
      t('editor.scale.total', { value: money(list.total) }),
    ].join('\n');
  }

  async function share() {
    const text = asText();
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      showToast({ message: t('editor.scale.copied') });
    } catch {
      /* the user cancelled sharing */
    }
  }

  return (
    <Sheet
      open={open}
      title={t('editor.scale.title')}
      onClose={onClose}
      closeLabel={t('common.done')}
    >
      <NumberField
        label={t('editor.scale.factor')}
        value={factorText}
        onChange={setFactorText}
        suffix="×"
        hint={t('editor.scale.factorHint', {
          units: valid ? formatQty(dec(recipe.yieldQty).times(factor), locale) : '—',
          unit: t(`units.${recipe.yieldUnit}`),
        })}
        error={factorText.trim() && !valid ? t('errors.range', { min: 0.1, max: 100 }) : undefined}
      />
      {list ? (
        <>
          <ul className="flex flex-col divide-y divide-border" data-testid="shopping-list">
            {[...lines, ...extras].map((l) => (
              <li key={l.key} className="py-2 tabular-nums">
                {l.text}
              </li>
            ))}
          </ul>
          <p className="font-semibold">{t('editor.scale.total', { value: money(list.total) })}</p>
          {list.incomplete ? (
            <p className="text-sm text-caution">{t('editor.scale.incomplete')}</p>
          ) : null}
          <Button block onClick={() => void share()}>
            {t('editor.scale.copy')}
          </Button>
        </>
      ) : null}
    </Sheet>
  );
}
