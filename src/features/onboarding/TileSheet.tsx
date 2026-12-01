import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDb, useLanguage, useRepos, useSettings } from '../../app/hooks';
import { getTemplate, newId, type PickerEditRecord, type PickerItemRecord } from '../../data';
import { Button } from '../../ui/Button';
import { Illustration } from '../../ui/illustrations';
import { templateLook, TONE_BG, type Look } from '../../ui/look';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toast';
import { LookPicker } from './LookPicker';
import type { PickerTile } from './picker';

export type TileSheetMode = { kind: 'add'; group: string } | { kind: 'edit'; tile: PickerTile };

const sameLook = (a: Look | undefined, b: Look | undefined) =>
  !!a && !!b && a.illustration === b.illustration && a.tone === b.tone;

/**
 * "Your own product" (add to a section) and "Edit tile" (rename, another picture or colour; hide a
 * built-in tile or delete your own). Everything is stored in Settings, so it travels with backups.
 */
export function TileSheet({
  mode,
  sections,
  onClose,
  onAdded,
}: {
  mode: TileSheetMode;
  /** Sections the item can live in (key + title), in display order. */
  sections: readonly { key: string; title: string }[];
  onClose: () => void;
  /** After adding: the section to open. */
  onAdded: (group: string) => void;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const lang = useLanguage();
  const settings = useSettings();
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), [db]);
  const nameId = useId();
  const groupId = useId();
  const sourceId = useId();

  const tile = mode.kind === 'edit' ? mode.tile : undefined;
  const item = tile?.item;
  const builtIn = tile?.templateKey;
  const [name, setName] = useState(tile?.name ?? '');
  const [look, setLook] = useState<Look>(tile?.look ?? { illustration: 'slice', tone: 'peach' });
  const [group, setGroup] = useState<string>(
    mode.kind === 'add' ? mode.group : (tile?.group ?? 'kitchen'),
  );
  const [source, setSource] = useState(item?.sourceRecipeId ?? '');
  const [error, setError] = useState<string>();

  if (!settings) return null;
  const items = settings.pickerItems ?? [];
  const edits = settings.pickerEdits ?? {};
  const groupTitle = (g: string) => sections.find((x) => x.key === g)?.title ?? g;

  async function saveEdits(next: Record<string, PickerEditRecord>) {
    await repos.settings.update({ pickerEdits: next });
  }

  async function save() {
    const clean = name.trim();
    if (!clean) {
      setError(t('onboarding.pick.tile.nameRequired'));
      return;
    }
    if (mode.kind === 'add') {
      const added: PickerItemRecord = {
        id: newId(),
        group,
        name: clean,
        look,
        ...(source ? { sourceRecipeId: source } : {}),
        createdAt: new Date().toISOString(),
      };
      await repos.settings.update({ pickerItems: [...items, added] });
      showToast({ message: t('onboarding.pick.tile.added', { section: groupTitle(group) }) });
      onAdded(group);
      onClose();
      return;
    }
    if (item) {
      const updated: PickerItemRecord = {
        ...item,
        group,
        name: clean,
        look,
        createdAt: item.createdAt,
      };
      if (source) updated.sourceRecipeId = source;
      else delete updated.sourceRecipeId;
      await repos.settings.update({
        pickerItems: items.map((i) => (i.id === item.id ? updated : i)),
      });
    } else if (builtIn) {
      const original = getTemplate(builtIn)?.names[lang];
      const edit: PickerEditRecord = {
        ...(clean !== original ? { name: clean } : {}),
        ...(sameLook(look, templateLook(builtIn)) ? {} : { look }),
        ...(edits[builtIn]?.hidden ? { hidden: true } : {}),
      };
      const next = { ...edits };
      if (Object.keys(edit).length) next[builtIn] = edit;
      else delete next[builtIn];
      await saveEdits(next);
    }
    showToast({ message: t('onboarding.pick.tile.saved') });
    onClose();
  }

  async function setHidden(hidden: boolean) {
    if (!builtIn) return;
    const edit: PickerEditRecord = { ...edits[builtIn] };
    if (hidden) edit.hidden = true;
    else delete edit.hidden;
    const next = { ...edits };
    if (Object.keys(edit).length) next[builtIn] = edit;
    else delete next[builtIn];
    await saveEdits(next);
    if (hidden) showToast({ message: t('onboarding.pick.tile.hiddenDone'), durationMs: 6000 });
    onClose();
  }

  async function reset() {
    if (!builtIn) return;
    const next = { ...edits };
    delete next[builtIn];
    await saveEdits(next);
    showToast({ message: t('onboarding.pick.tile.saved') });
    onClose();
  }

  async function remove() {
    if (!item) return;
    await repos.settings.update({ pickerItems: items.filter((i) => i.id !== item.id) });
    showToast({ message: t('onboarding.pick.tile.deleted') });
    onClose();
  }

  const own = mode.kind === 'add' || !!item;
  return (
    <Sheet
      open
      title={t(
        mode.kind === 'add' ? 'onboarding.pick.tile.newTitle' : 'onboarding.pick.tile.editTitle',
      )}
      onClose={onClose}
      closeLabel={t('common.close')}
    >
      <div className="flex justify-center">
        <div
          aria-hidden="true"
          className={[
            'flex min-h-28 w-40 flex-col items-center justify-center gap-1.5 rounded-card p-3 text-center leading-snug font-extrabold shadow-card',
            TONE_BG[look.tone],
          ].join(' ')}
        >
          <Illustration name={look.illustration} size={48} className="text-text" />
          <span className="line-clamp-2 break-words">{name.trim() || '…'}</span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className="text-sm font-medium text-muted">
          {t('onboarding.pick.tile.name')}
        </label>
        <input
          id={nameId}
          value={name}
          maxLength={80}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${nameId}-error` : undefined}
          onChange={(e) => {
            setName(e.target.value);
            setError(undefined);
          }}
          className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
        />
        {error ? (
          <p id={`${nameId}-error`} className="text-sm font-semibold text-danger">
            {error}
          </p>
        ) : null}
      </div>

      {own ? (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor={groupId} className="text-sm font-medium text-muted">
              {t('onboarding.pick.tile.section')}
            </label>
            <select
              id={groupId}
              value={group}
              onChange={(e) => setGroup(e.target.value)}
              className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
            >
              {sections.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={sourceId} className="text-sm font-medium text-muted">
              {t('onboarding.pick.tile.source')}
            </label>
            <select
              id={sourceId}
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
            >
              <option value="">{t('onboarding.pick.tile.sourceBlank')}</option>
              {(recipes ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <p className="text-sm text-muted">{t('onboarding.pick.tile.sourceHint')}</p>
          </div>
        </>
      ) : null}

      <LookPicker look={look} setLook={setLook} />

      <Button block onClick={() => void save()}>
        {t(mode.kind === 'add' ? 'onboarding.pick.tile.add' : 'onboarding.pick.tile.save')}
      </Button>
      {builtIn ? (
        <div className="flex flex-wrap justify-center gap-x-4">
          {tile.hidden ? (
            <Button variant="ghost" onClick={() => void setHidden(false)}>
              {t('onboarding.pick.edit.show')}
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => void setHidden(true)}>
              {t('onboarding.pick.tile.hide')}
            </Button>
          )}
          {tile.edited ? (
            <Button variant="ghost" onClick={() => void reset()}>
              {t('onboarding.pick.tile.reset')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {item ? (
        <Button variant="ghost" onClick={() => void remove()} className="text-danger">
          {t('onboarding.pick.tile.delete')}
        </Button>
      ) : null}
    </Sheet>
  );
}
