import { Check, ChevronDown, Mic, Pencil, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useDb, useLanguage, useRepos, useSettings } from '../../app/hooks';
import { useProGate } from '../../app/pro';
import { FREE_LIMITS } from '../../config';
import type { RecipeRecord, TemplateGroupKey } from '../../data';
import { analytics } from '../../services/analytics';
import { listenOnce, speechAvailable } from '../../services/speech';
import { Button } from '../../ui/Button';
import { Illustration } from '../../ui/illustrations';
import { TONE_BG } from '../../ui/look';
import { Screen } from '../../ui/Screen';
import { showToast } from '../../ui/toast';
import { pickerSections, searchTiles, type PickerSection, type PickerTile } from './picker';
import { TileSheet, type TileSheetMode } from './TileSheet';

function Tile({
  tile,
  editing,
  onPick,
}: {
  tile: PickerTile;
  editing: boolean;
  onPick: (tile: PickerTile) => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => onPick(tile)}
      data-testid={`tile-${tile.id}`}
      aria-label={editing ? `${t('onboarding.pick.edit.badge')}: ${tile.name}` : undefined}
      className={[
        'relative flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-card p-3 text-center text-base leading-snug font-extrabold break-words shadow-card',
        'transition-transform hover:-translate-y-0.5',
        TONE_BG[tile.look.tone],
        tile.hidden ? 'opacity-55' : '',
      ].join(' ')}
    >
      <Illustration name={tile.look.illustration} size={48} className="text-text" />
      {tile.name}
      {tile.item ? (
        <span className="absolute top-2 left-2 rounded-full bg-surface/80 px-2 py-0.5 text-xs font-bold text-accent">
          {t('onboarding.pick.mine')}
        </span>
      ) : null}
      {editing ? (
        <span
          aria-hidden="true"
          className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-surface text-accent"
        >
          <Pencil size={14} />
        </span>
      ) : null}
    </button>
  );
}

function AddOwnTile({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onAdd}
      className="flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-card border-2 border-dashed border-border p-3 text-center font-bold text-accent"
    >
      <Plus aria-hidden="true" size={28} />
      {t('onboarding.pick.addOwn')}
    </button>
  );
}

function SectionBlock({
  section,
  open,
  editing,
  onToggle,
  onPick,
  onAdd,
}: {
  section: PickerSection;
  open: boolean;
  editing: boolean;
  onToggle: () => void;
  onPick: (tile: PickerTile) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const panelId = `section-${section.key}`;
  const tone = section.tiles[0]?.look.tone ?? section.hidden[0]?.look.tone ?? 'butter';
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex min-h-16 w-full items-center gap-3 rounded-card bg-surface p-3 text-left shadow-card"
        >
          <span
            aria-hidden="true"
            className={[
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl',
              TONE_BG[tone],
            ].join(' ')}
          >
            <Illustration name={section.icon} size={34} className="text-text" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-lg leading-tight font-extrabold break-words">
              {t(`onboarding.pick.groups.${section.key}`)}
            </span>
            <span className="text-sm font-semibold text-muted">
              {t('onboarding.pick.sectionCount', { count: section.tiles.length })}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            size={22}
            className={['shrink-0 transition-transform', open ? 'rotate-180' : ''].join(' ')}
          />
        </button>
      </h2>
      {open ? (
        <div id={panelId} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            {section.tiles.map((tile) => (
              <Tile key={tile.id} tile={tile} editing={editing} onPick={onPick} />
            ))}
            <AddOwnTile onAdd={onAdd} />
          </div>
          {editing && section.hidden.length ? (
            <>
              <p className="text-sm font-semibold text-muted">
                {t('onboarding.pick.edit.hidden', { count: section.hidden.length })}
              </p>
              <div className="grid grid-cols-2 gap-3">
                {section.hidden.map((tile) => (
                  <Tile key={tile.id} tile={tile} editing onPick={onPick} />
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/**
 * "What do you make?" (TZ §6 step 2): folded sections that open into picture tiles; one tap
 * creates a product. Quick search (typing or voice), the person's own tiles in any section, and
 * editing tiles (name, picture, colour, hide).
 */
export function TemplatePicker() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const lang = useLanguage();
  const db = useDb();
  const repos = useRepos();
  const settings = useSettings();
  const gate = useProGate();
  const [busy, setBusy] = useState(false);
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<TileSheetMode | null>(null);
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

  const sections = useMemo(
    () => pickerSections(lang, settings?.pickerEdits, settings?.pickerItems),
    [lang, settings?.pickerEdits, settings?.pickerItems],
  );
  const searching = query.trim().length > 0;
  const results = useMemo(() => searchTiles(sections, query), [sections, query]);

  async function start(create: () => Promise<RecipeRecord>, analyticsKey: string) {
    if (!settings || busy) return;
    if (
      settings.onboardingDone &&
      (await repos.recipes.count()) >= FREE_LIMITS.products &&
      !gate('product_limit')
    ) {
      return;
    }
    setBusy(true);
    try {
      // Restarting onboarding replaces the unsaved draft instead of piling up copies.
      if (!settings.onboardingDone && settings.draftRecipeId) {
        await repos.recipes.remove(settings.draftRecipeId);
      }
      const recipe = await create();
      await repos.settings.update({ draftRecipeId: recipe.id });
      analytics.track({ name: 'template_selected', template: analyticsKey });
      navigate(`/p/${recipe.id}/prices`);
    } finally {
      setBusy(false);
    }
  }

  function blank(name?: string) {
    if (!settings) return;
    void start(
      () => repos.recipes.createFromTemplate('blank', lang, settings, name ? { name } : {}),
      'blank',
    );
  }

  function pick(tile: PickerTile) {
    if (!settings) return;
    if (editing || tile.hidden) {
      setSheet({ kind: 'edit', tile });
      return;
    }
    const key = tile.templateKey;
    if (key) {
      void start(
        () =>
          repos.recipes.createFromTemplate(
            key,
            lang,
            settings,
            tile.edited ? { name: tile.name, look: tile.look } : {},
          ),
        key,
      );
      return;
    }
    const item = tile.item;
    if (!item) return;
    void start(async () => {
      const source = item.sourceRecipeId ? await db.recipes.get(item.sourceRecipeId) : undefined;
      if (source) {
        const copy = await repos.recipes.duplicate(source.id, item.name);
        return repos.recipes.update(copy.id, { look: item.look });
      }
      return repos.recipes.createFromTemplate('blank', lang, settings, {
        name: item.name,
        look: item.look,
      });
    }, 'own');
  }

  async function voice() {
    setListening(true);
    try {
      const heard = await listenOnce(lang, t('onboarding.pick.search.voicePrompt'));
      if (heard) setQuery(heard);
    } catch {
      showToast({ message: t('onboarding.pick.search.voiceFailed') });
    } finally {
      setListening(false);
    }
  }

  function toggle(key: string) {
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <Screen
      title={t('onboarding.pick.title')}
      onBack={() => history.back()}
      backLabel={t('common.back')}
      footer={
        <Button variant="ghost" block onClick={() => blank()} disabled={busy}>
          {t('onboarding.pick.skip')}
        </Button>
      }
    >
      <div
        role="search"
        className="flex items-center gap-1 rounded-full border border-border bg-surface pl-4 shadow-card focus-within:outline-3 focus-within:outline-accent"
      >
        <Search aria-hidden="true" size={20} className="shrink-0 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t('onboarding.pick.search.label')}
          placeholder={t('onboarding.pick.search.placeholder')}
          enterKeyHint="search"
          className="min-h-12 min-w-0 flex-1 bg-transparent px-2 text-base outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t('onboarding.pick.search.clear')}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-muted"
          >
            <X aria-hidden="true" size={20} />
          </button>
        ) : null}
        {canSpeak ? (
          <button
            type="button"
            onClick={() => void voice()}
            disabled={listening}
            aria-label={t('onboarding.pick.search.voice')}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-accent disabled:opacity-50"
          >
            <Mic aria-hidden="true" size={22} />
          </button>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-muted">
          {editing ? t('onboarding.pick.edit.hint') : t('onboarding.pick.hint')}
        </p>
        <Button
          variant="ghost"
          className="max-w-full self-end px-3"
          aria-pressed={editing}
          onClick={() => setEditing((e) => !e)}
        >
          {editing ? (
            <Check aria-hidden="true" size={18} />
          ) : (
            <Pencil aria-hidden="true" size={18} />
          )}
          {editing ? t('onboarding.pick.edit.done') : t('onboarding.pick.edit.start')}
        </Button>
      </div>

      {searching ? (
        <section aria-label={t('onboarding.pick.search.label')} className="flex flex-col gap-3">
          <p role="status" className="text-sm font-semibold text-muted">
            {results.length
              ? t('onboarding.pick.search.results', { count: results.length })
              : t('onboarding.pick.search.none', { query: query.trim() })}
          </p>
          {results.length ? (
            <div className="grid grid-cols-2 gap-3">
              {results.map((tile) => (
                <Tile key={tile.id} tile={tile} editing={editing} onPick={pick} />
              ))}
            </div>
          ) : null}
          <Button variant="secondary" block disabled={busy} onClick={() => blank(query.trim())}>
            <Plus aria-hidden="true" size={20} />
            {t('onboarding.pick.search.create', { name: query.trim() })}
          </Button>
        </section>
      ) : (
        sections.map((section) => (
          <SectionBlock
            key={section.key}
            section={section}
            open={openKeys.has(section.key)}
            editing={editing}
            onToggle={() => toggle(section.key)}
            onPick={pick}
            onAdd={() => setSheet({ kind: 'add', group: section.key })}
          />
        ))
      )}

      {sheet ? (
        <TileSheet
          key={sheet.kind === 'add' ? `add-${sheet.group}` : sheet.tile.id}
          mode={sheet}
          onClose={() => setSheet(null)}
          onAdded={(group: TemplateGroupKey) => setOpenKeys((prev) => new Set(prev).add(group))}
        />
      ) : null}
    </Screen>
  );
}
