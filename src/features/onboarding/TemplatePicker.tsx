import {
  Check,
  ChevronDown,
  FolderPlus,
  Mic,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useDb, useLanguage, useRepos, useSettings } from '../../app/hooks';
import { useProGate } from '../../app/pro';
import { FREE_LIMITS } from '../../config';
import type { PickerSectionRecord, RecipeRecord } from '../../data';
import { analytics } from '../../services/analytics';
import { haptic } from '../../services/native';
import { listenOnce, speechAvailable } from '../../services/speech';
import { Button } from '../../ui/Button';
import { Illustration } from '../../ui/illustrations';
import { TONE_BG } from '../../ui/look';
import { Screen } from '../../ui/Screen';
import { showToast } from '../../ui/toast';
import {
  hiddenSections,
  layoutOf,
  pickerSections,
  searchTiles,
  type PickerSection,
  type PickerTile,
} from './picker';
import { SectionEditSheet, SectionMenuSheet } from './SectionSheets';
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

const LONG_PRESS_MS = 2000;

function SectionBlock({
  section,
  title,
  open,
  editing,
  onToggle,
  onMenu,
  onPick,
  onAdd,
}: {
  section: PickerSection;
  title: string;
  open: boolean;
  editing: boolean;
  onToggle: () => void;
  /** Long press (2 s) or "⋮": move / delete the section. */
  onMenu: () => void;
  onPick: (tile: PickerTile) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const panelId = `section-${section.key}`;
  const tone = section.tone ?? 'butter';
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const cancel = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    start.current = null;
  };
  return (
    <section className="flex flex-col gap-3" data-testid={`section-${section.key}`}>
      <div className="flex items-stretch gap-1 rounded-card bg-surface shadow-card">
        <h2 className="m-0 min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => {
              if (longPressed.current) {
                longPressed.current = false;
                return;
              }
              onToggle();
            }}
            onPointerDown={(e) => {
              longPressed.current = false;
              start.current = { x: e.clientX, y: e.clientY };
              timer.current = window.setTimeout(() => {
                longPressed.current = true;
                timer.current = undefined;
                haptic();
                onMenu();
              }, LONG_PRESS_MS);
            }}
            onPointerMove={(e) => {
              const s0 = start.current;
              if (s0 && Math.hypot(e.clientX - s0.x, e.clientY - s0.y) > 10) cancel();
            }}
            onPointerUp={cancel}
            onPointerCancel={cancel}
            onPointerLeave={cancel}
            onContextMenu={(e) => e.preventDefault()}
            style={{ WebkitTouchCallout: 'none' }}
            className="flex min-h-16 w-full items-center gap-3 rounded-card p-3 text-left select-none"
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
              <span className="text-lg leading-tight font-extrabold break-words">{title}</span>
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
        <button
          type="button"
          onClick={onMenu}
          aria-label={t('onboarding.pick.section.actions', { name: title })}
          title={t('onboarding.pick.section.actions', { name: title })}
          className="flex w-12 shrink-0 items-center justify-center rounded-card text-muted hover:bg-surface-2"
        >
          <MoreVertical aria-hidden="true" size={20} />
        </button>
      </div>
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
 * "What are we working on?" (TZ §6 step 2): folded sections (built-in and the person's own,
 * in their order; long press or "⋮" to move or delete) that open into picture tiles; one tap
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
  const [sectionMenu, setSectionMenu] = useState<PickerSection | null>(null);
  const [sectionEdit, setSectionEdit] = useState<{
    section?: PickerSectionRecord | undefined;
  } | null>(null);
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

  const layout = useMemo(() => layoutOf(settings), [settings]);
  const sections = useMemo(
    () => pickerSections(lang, settings?.pickerEdits, settings?.pickerItems, layout),
    [lang, settings?.pickerEdits, settings?.pickerItems, layout],
  );
  const titleOf = (s: Pick<PickerSection, 'key' | 'own'>) =>
    s.own?.name ?? t(`onboarding.pick.groups.${s.key}`);
  const hiddenKeys = hiddenSections(layout);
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

  /** "Create «…»" when the search finds nothing: an empty product with that name. */
  function blank(name: string) {
    if (!settings) return;
    void start(() => repos.recipes.createFromTemplate('blank', lang, settings, { name }), 'blank');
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
        <Button variant="secondary" block onClick={() => setSectionEdit({})}>
          <FolderPlus aria-hidden="true" size={20} />
          {t('onboarding.pick.section.new')}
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
        <p className="text-sm text-muted">{t('onboarding.pick.section.menuHint')}</p>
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
            title={titleOf(section)}
            open={openKeys.has(section.key)}
            editing={editing}
            onToggle={() => toggle(section.key)}
            onMenu={() => setSectionMenu(section)}
            onPick={pick}
            onAdd={() => setSheet({ kind: 'add', group: section.key })}
          />
        ))
      )}

      {editing && hiddenKeys.length && !searching ? (
        <section className="flex flex-col gap-2" aria-labelledby="hidden-sections">
          <h2 id="hidden-sections" className="text-sm font-bold text-muted">
            {t('onboarding.pick.section.hiddenTitle')}
          </h2>
          {hiddenKeys.map((key) => (
            <Button
              key={key}
              variant="ghost"
              className="self-start"
              onClick={() =>
                void repos.settings.update({
                  pickerHiddenSections: (settings?.pickerHiddenSections ?? []).filter(
                    (k) => k !== key,
                  ),
                })
              }
            >
              {t('onboarding.pick.section.restore', { name: titleOf({ key }) })}
            </Button>
          ))}
        </section>
      ) : null}

      {sectionMenu ? (
        <SectionMenuSheet
          key={sectionMenu.key}
          sectionKey={sectionMenu.key}
          title={titleOf(sectionMenu)}
          own={sectionMenu.own}
          onClose={() => setSectionMenu(null)}
          onEdit={() => {
            setSectionEdit({ section: sectionMenu.own });
            setSectionMenu(null);
          }}
        />
      ) : null}
      {sectionEdit ? (
        <SectionEditSheet
          section={sectionEdit.section}
          onClose={() => setSectionEdit(null)}
          onSaved={(key) => setOpenKeys((prev) => new Set(prev).add(key))}
        />
      ) : null}

      {sheet ? (
        <TileSheet
          key={sheet.kind === 'add' ? `add-${sheet.group}` : sheet.tile.id}
          mode={sheet}
          sections={sections.map((s) => ({ key: s.key, title: titleOf(s) }))}
          onClose={() => setSheet(null)}
          onAdded={(group) => setOpenKeys((prev) => new Set(prev).add(group))}
        />
      ) : null}
    </Screen>
  );
}
