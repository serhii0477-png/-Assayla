import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Pencil, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRepos, useSettings } from '../../app/hooks';
import { newId, type PickerSectionRecord } from '../../data';
import { Button } from '../../ui/Button';
import { Illustration } from '../../ui/illustrations';
import { TONE_BG, type Look } from '../../ui/look';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toast';
import { LookPicker } from './LookPicker';
import { layoutOf, moveSection, ownSectionKey, sectionOrder } from './picker';

/** New own section (name + picture + colour), or editing one. */
export function SectionEditSheet({
  section,
  onClose,
  onSaved,
}: {
  section?: PickerSectionRecord | undefined;
  onClose: () => void;
  /** Key of the created / edited section (to open it). */
  onSaved: (key: string) => void;
}) {
  const { t } = useTranslation();
  const repos = useRepos();
  const settings = useSettings();
  const nameId = useId();
  const [name, setName] = useState(section?.name ?? '');
  const [look, setLook] = useState<Look>(
    section?.look ?? { illustration: 'cake', tone: 'lavender' },
  );
  const [error, setError] = useState<string>();
  if (!settings) return null;

  async function save() {
    const clean = name.trim();
    if (!clean) {
      setError(t('onboarding.pick.section.nameRequired'));
      return;
    }
    const sections = settings?.pickerSections ?? [];
    if (section) {
      await repos.settings.update({
        pickerSections: sections.map((s) =>
          s.id === section.id ? { ...s, name: clean, look } : s,
        ),
      });
      showToast({ message: t('onboarding.pick.tile.saved') });
      onSaved(ownSectionKey(section.id));
    } else {
      const created: PickerSectionRecord = {
        id: newId(),
        name: clean,
        look,
        createdAt: new Date().toISOString(),
      };
      const next = [...sections, created];
      await repos.settings.update({
        pickerSections: next,
        // New sections go to the end of the list.
        pickerSectionOrder: sectionOrder({ ...layoutOf(settings), sections: next }),
      });
      showToast({ message: t('onboarding.pick.section.created', { name: clean }) });
      onSaved(ownSectionKey(created.id));
    }
    onClose();
  }

  return (
    <Sheet
      open
      title={t(section ? 'onboarding.pick.section.editTitle' : 'onboarding.pick.section.newTitle')}
      onClose={onClose}
      closeLabel={t('common.close')}
    >
      <div
        aria-hidden="true"
        className="flex min-h-16 items-center gap-3 rounded-card bg-surface-2 p-3"
      >
        <span
          className={[
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl',
            TONE_BG[look.tone],
          ].join(' ')}
        >
          <Illustration name={look.illustration} size={34} className="text-text" />
        </span>
        <span className="text-lg font-extrabold break-words">{name.trim() || '…'}</span>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className="text-sm font-medium text-muted">
          {t('onboarding.pick.section.name')}
        </label>
        <input
          id={nameId}
          value={name}
          maxLength={60}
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
      <LookPicker look={look} setLook={setLook} />
      <Button block onClick={() => void save()}>
        {t(section ? 'onboarding.pick.tile.save' : 'onboarding.pick.section.create')}
      </Button>
    </Sheet>
  );
}

/**
 * Long press (2 s) or "⋮" on a section: move it (up, down, first, last), rename your own one,
 * or delete it with all its tiles (built-in ones are hidden and can be brought back). Products
 * already saved on Home are never touched. "Undo" restores the section.
 */
export function SectionMenuSheet({
  sectionKey,
  title,
  own,
  onClose,
  onEdit,
}: {
  sectionKey: string;
  title: string;
  own?: PickerSectionRecord | undefined;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const repos = useRepos();
  const settings = useSettings();
  const [confirm, setConfirm] = useState(false);
  if (!settings) return null;
  const layout = layoutOf(settings);
  const hidden = new Set(layout.hidden ?? []);
  const visible = sectionOrder(layout).filter((k) => !hidden.has(k));
  const position = visible.indexOf(sectionKey);

  async function move(to: 'up' | 'down' | 'first' | 'last') {
    const full = sectionOrder(layout);
    // Move among the visible sections; hidden ones keep their place at the end.
    const moved = moveSection(visible, sectionKey, to);
    await repos.settings.update({
      pickerSectionOrder: [...moved, ...full.filter((k) => hidden.has(k))],
    });
  }

  async function remove() {
    const before = {
      pickerSections: settings?.pickerSections,
      pickerItems: settings?.pickerItems,
      pickerSectionOrder: settings?.pickerSectionOrder,
      pickerHiddenSections: settings?.pickerHiddenSections,
    };
    const items = (settings?.pickerItems ?? []).filter((i) => i.group !== sectionKey);
    await repos.settings.update(
      own
        ? {
            pickerSections: (settings?.pickerSections ?? []).filter((s) => s.id !== own.id),
            pickerItems: items,
            pickerSectionOrder: sectionOrder(layout).filter((k) => k !== sectionKey),
          }
        : {
            pickerItems: items,
            pickerHiddenSections: [...new Set([...(layout.hidden ?? []), sectionKey])],
          },
    );
    onClose();
    showToast({
      message: t('onboarding.pick.section.deleted', { name: title }),
      actionLabel: t('common.undo'),
      durationMs: 8000,
      onAction: () => void repos.settings.update(before),
    });
  }

  const moves = [
    { to: 'first' as const, Icon: ArrowUpToLine, label: t('onboarding.pick.section.first') },
    { to: 'up' as const, Icon: ArrowUp, label: t('onboarding.pick.section.up') },
    { to: 'down' as const, Icon: ArrowDown, label: t('onboarding.pick.section.down') },
    { to: 'last' as const, Icon: ArrowDownToLine, label: t('onboarding.pick.section.last') },
  ];
  return (
    <Sheet open title={title} onClose={onClose} closeLabel={t('common.close')}>
      {confirm ? (
        <>
          <p className="font-semibold">{t('onboarding.pick.section.confirm', { name: title })}</p>
          <button
            type="button"
            onClick={() => void remove()}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-danger-soft px-6 text-base font-bold text-danger"
          >
            {t('onboarding.pick.section.confirmYes')}
          </button>
          <Button variant="ghost" block onClick={() => setConfirm(false)}>
            {t('common.cancel')}
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm font-semibold text-muted" role="status">
            {t('onboarding.pick.section.position', {
              current: position + 1,
              total: visible.length,
            })}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {moves.map(({ to, Icon, label }) => (
              <Button
                key={to}
                variant="secondary"
                disabled={
                  ((to === 'up' || to === 'first') && position <= 0) ||
                  ((to === 'down' || to === 'last') && position >= visible.length - 1)
                }
                onClick={() => void move(to)}
              >
                <Icon aria-hidden="true" size={18} />
                {label}
              </Button>
            ))}
          </div>
          {own ? (
            <Button variant="ghost" block onClick={onEdit}>
              <Pencil aria-hidden="true" size={18} />
              {t('onboarding.pick.section.edit')}
            </Button>
          ) : null}
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-base font-bold text-danger"
          >
            <Trash2 aria-hidden="true" size={18} />
            {t('onboarding.pick.section.delete')}
          </button>
        </>
      )}
    </Sheet>
  );
}
