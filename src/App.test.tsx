import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { getDb, initDatabase } from './data';
import i18n, { initI18n } from './i18n';

describe('App skeleton', () => {
  beforeEach(async () => {
    const db = getDb();
    await Promise.all([db.settings.clear(), db.recipes.clear(), db.ingredients.clear()]);
    await initDatabase(db, 'en-US', 'en');
    initI18n('en');
    await i18n.changeLanguage('en');
  });

  it('switches language without reload and saves it in settings', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Know what your work is really worth' }),
    ).toBeInTheDocument();

    await user.click(await screen.findByRole('radio', { name: 'Українська' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Дізнайтесь, скільки реально коштує ваша робота',
      }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('uk');
    await waitFor(async () => expect((await getDb().settings.get('app'))?.language).toBe('uk'));
  });

  it('applies and saves the theme', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('status');

    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    await waitFor(async () => expect((await getDb().settings.get('app'))?.theme).toBe('dark'));

    await user.click(screen.getByRole('radio', { name: 'System' }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('shows saved data and adds a sample product from a template', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(
      await screen.findByText('Saved on this device: 0 products, 0 ingredients.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add a sample product (test)' }));
    expect(
      await screen.findByText('Saved on this device: 1 products, 8 ingredients.'),
    ).toBeInTheDocument();
  });

  it('shows margin status as words, not colour only', () => {
    render(<App />);
    for (const word of ['Losing money', 'Careful', 'Good']) {
      expect(screen.getByText(word)).toBeInTheDocument();
    }
  });
});
