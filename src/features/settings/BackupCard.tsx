import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDb } from '../../data';
import type { Backup, ParseBackupError } from '../../data/backup';
import { downloadTextFile, readTextFile } from '../../services/files';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';

type State =
  | { step: 'idle' }
  | { step: 'confirm'; backup: Backup; recipes: number; ingredients: number }
  | { step: 'error'; code: ParseBackupError['code'] | 'file_too_large' }
  | { step: 'done'; message: 'exported' | 'restored' };

/** Backup to / restore from one JSON file (TZ §4). Import never replaces data without confirmation. */
export function BackupCard() {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: 'idle' });

  async function exportData() {
    const { exportBackup, serializeBackup, backupFileName } = await import('../../data/backup');
    downloadTextFile(backupFileName(), serializeBackup(await exportBackup(getDb())));
    setState({ step: 'done', message: 'exported' });
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    const { parseBackup } = await import('../../data/backup');
    let text: string;
    try {
      text = await readTextFile(file);
    } catch {
      setState({ step: 'error', code: 'file_too_large' });
      return;
    }
    const result = parseBackup(text);
    if (!result.ok) setState({ step: 'error', code: result.error.code });
    else
      setState({
        step: 'confirm',
        backup: result.backup,
        recipes: result.summary.recipes,
        ingredients: result.summary.ingredients,
      });
    if (input.current) input.current.value = '';
  }

  async function apply(backup: Backup) {
    const { applyBackup } = await import('../../data/backup');
    await applyBackup(getDb(), backup);
    setState({ step: 'done', message: 'restored' });
  }

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="backup-title">
      <div>
        <h2 id="backup-title" className="text-lg font-bold">
          {t('backup.title')}
        </h2>
        <p className="text-sm text-muted">{t('backup.hint')}</p>
      </div>

      {state.step === 'confirm' ? (
        <div role="alertdialog" aria-labelledby="backup-confirm" className="flex flex-col gap-3">
          <p id="backup-confirm" className="font-semibold">
            {t('backup.confirm.title')}
          </p>
          <p className="text-sm">
            {t('backup.confirm.body', { recipes: state.recipes, ingredients: state.ingredients })}
          </p>
          <Button onClick={() => void apply(state.backup)}>{t('backup.confirm.apply')}</Button>
          <Button variant="ghost" onClick={() => setState({ step: 'idle' })}>
            {t('backup.confirm.cancel')}
          </Button>
        </div>
      ) : (
        <>
          <Button variant="secondary" onClick={() => void exportData()}>
            {t('backup.export')}
          </Button>
          <Button variant="secondary" onClick={() => input.current?.click()}>
            {t('backup.import')}
          </Button>
          <input
            ref={input}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-label={t('backup.import')}
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </>
      )}

      {state.step === 'error' ? (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">
          {t(`backup.error.${state.code}`)}
        </p>
      ) : null}
      {state.step === 'done' ? (
        <p role="status" className="rounded-xl bg-good-soft p-3 text-sm text-good">
          {t(`backup.${state.message}`)}
        </p>
      ) : null}
    </Card>
  );
}
