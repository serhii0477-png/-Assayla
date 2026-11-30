import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDb, useLanguage, useLocale, useRepos } from '../../app/hooks';
import { libraryItem, type RecipeRecord } from '../../data';
import { dec } from '../../domain';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { formatQty } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toast';
import { suggestIngredients, templateName } from './suggest';

/**
 * "What else to add?" — typical ingredients of similar products (offline, from the built-in
 * products). Nothing is ticked: the person chooses, then "Add selected".
 */
export function SuggestSheet({
  recipe,
  target,
  open,
  onClose,
}: {
  recipe: RecipeRecord;
  target: 'lines' | 'packaging';
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const lang = useLanguage();
  const locale = useLocale();
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]);
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const [busy, setBusy] = useState(false);

  const suggestions = useMemo(
    () => (ingredients ? suggestIngredients(recipe, ingredients, target) : []),
    [recipe, ingredients, target],
  );

  function toggle(key: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function add() {
    const items = suggestions.filter((s) => picked.has(s.seedKey));
    if (!items.length || busy) return;
    setBusy(true);
    try {
      await repos.recipes.addLibraryLines(recipe.id, target, items, lang);
      analytics.track({ name: 'suggestions_added', count: items.length });
      showToast({ message: t('editor.suggest.added', { count: items.length }) });
      setPicked(new Set());
      onClose();
    } finally {
      setBusy(false);
    }
  }

  const all = suggestions.length > 0 && suggestions.every((s) => picked.has(s.seedKey));
  return (
    <Sheet
      open={open}
      title={t('editor.suggest.title')}
      onClose={onClose}
      closeLabel={t('common.close')}
    >
      <p className="text-sm text-muted">{t('editor.suggest.hint')}</p>
      {suggestions.length === 0 ? (
        <p className="font-semibold">{t('editor.suggest.none')}</p>
      ) : (
        <>
          <button
            type="button"
            className="min-h-12 self-start font-bold text-accent"
            onClick={() => setPicked(all ? new Set() : new Set(suggestions.map((s) => s.seedKey)))}
          >
            {all ? t('editor.suggest.clearAll') : t('editor.suggest.selectAll')}
          </button>
          <ul className="flex flex-col divide-y divide-border" data-testid="suggestions">
            {suggestions.map((s) => {
              const item = libraryItem(s.seedKey);
              const name = item?.names[lang] ?? s.seedKey;
              return (
                <li key={s.seedKey}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                    <input
                      type="checkbox"
                      className="h-6 w-6 shrink-0 accent-[var(--accent)]"
                      checked={picked.has(s.seedKey)}
                      onChange={() => toggle(s.seedKey)}
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="break-words">
                        <span className="text-muted tabular-nums">
                          {formatQty(dec(s.qty), locale)} {t(`units.${s.unit}`)}
                        </span>{' '}
                        <span className="font-semibold">{name}</span>
                      </span>
                      <span className="text-xs text-muted">
                        {t('editor.suggest.from', { name: templateName(s.fromTemplate, lang) })}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <Button block disabled={picked.size === 0 || busy} onClick={() => void add()}>
            {t('editor.suggest.add', { count: picked.size })}
          </Button>
        </>
      )}
    </Sheet>
  );
}
