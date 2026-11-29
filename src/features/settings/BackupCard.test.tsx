import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb, initDatabase, repositories } from '../../data';
import { exportBackup, serializeBackup } from '../../data/backup';
import i18n, { initI18n } from '../../i18n';
import { BackupCard } from './BackupCard';

function file(text: string, name = 'backup.json') {
  return new File([text], name, { type: 'application/json' });
}

describe('BackupCard', () => {
  beforeEach(async () => {
    const db = getDb();
    await Promise.all([db.settings.clear(), db.recipes.clear(), db.ingredients.clear()]);
    await initDatabase(db, 'en-US', 'en');
    initI18n('en');
    await i18n.changeLanguage('en');
  });

  it('a corrupted file shows a human message and changes nothing', async () => {
    const user = userEvent.setup();
    const db = getDb();
    await repositories(db).recipes.createFromTemplate(
      'cake',
      'en',
      (await db.settings.get('app'))!,
    );
    render(<BackupCard />);

    await user.upload(screen.getByLabelText('Restore from file'), file('{"oops":'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This is not an Assayla backup file. Nothing was changed.',
    );
    expect(await db.recipes.count()).toBe(1);

    await user.upload(screen.getByLabelText('Restore from file'), file('{"schemaVersion":1}'));
    expect(await screen.findByRole('alert')).toHaveTextContent('The file is damaged or incomplete');
  });

  it('a valid file asks for confirmation before replacing data', async () => {
    const user = userEvent.setup();
    const db = getDb();
    const json = serializeBackup(await exportBackup(db)); // empty data set
    await repositories(db).recipes.createFromTemplate(
      'cake',
      'en',
      (await db.settings.get('app'))!,
    );
    render(<BackupCard />);

    await user.upload(screen.getByLabelText('Restore from file'), file(json));
    expect(await screen.findByText('Replace all data with this file?')).toBeInTheDocument();
    expect(await db.recipes.count()).toBe(1); // nothing replaced yet

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await db.recipes.count()).toBe(1);

    await user.upload(screen.getByLabelText('Restore from file'), file(json));
    await user.click(await screen.findByRole('button', { name: 'Replace my data' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Data restored from the file.');
    expect(await db.recipes.count()).toBe(0);
  });
});
