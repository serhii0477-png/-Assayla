import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { resetSession } from './app/session';
import { getDb, initDatabase, repositories } from './data';
import i18n, { initI18n } from './i18n';

async function resetData(locale = 'en-US') {
  const db = getDb();
  await Promise.all([
    db.settings.clear(),
    db.recipes.clear(),
    db.ingredients.clear(),
    db.channels.clear(),
  ]);
  await initDatabase(db, locale, 'en');
  initI18n('en');
  await i18n.changeLanguage('en');
  resetSession();
  window.location.hash = '#/';
}

describe('App routing', () => {
  beforeEach(async () => {
    await resetData();
  });

  it('first launch opens Welcome with detected region, no sign-up', async () => {
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: 'Find out what your work is really worth' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('English · USD · US')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /email/i })).toBeNull();
  });

  it('"Change" opens a sheet where language switches without reload and is saved', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Change' }));
    expect(screen.getByRole('dialog', { name: 'Language, currency, units' })).toBeInTheDocument();
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Language' }), 'uk');
    expect(
      await screen.findByRole('heading', {
        name: 'Дізнайтесь, скільки реально коштує ваша робота',
      }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('uk');
    await waitFor(async () => expect((await getDb().settings.get('app'))?.language).toBe('uk'));
    // Every language is offered under its own name.
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(
      expect.arrayContaining(['English', 'Українська', 'Русский', 'Polski', 'Deutsch', 'Español']),
    );
    await user.selectOptions(screen.getByRole('combobox', { name: 'Мова' }), 'de');
    expect(
      await screen.findByRole('heading', {
        name: 'Finde heraus, was deine Arbeit wirklich wert ist',
      }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('de');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('after onboarding, home shows products with cost and status words', async () => {
    const db = getDb();
    const repo = repositories(db);
    const settings = await repo.settings.update({ onboardingDone: true, hourlyRate: '15' });
    const cake = await repo.recipes.createFromTemplate('cake', 'en', settings);
    for (const ing of await repo.ingredients.list()) {
      await repo.ingredients.update(ing.id, { purchasePrice: '1' });
    }
    await repo.recipes.update(cake.id, { currentPrice: '10' });

    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hi!' })).toBeInTheDocument();
    const card = await screen.findByRole('link', { name: /Chocolate cake/ });
    expect(card).toHaveTextContent('Losing money');
    expect(card).toHaveTextContent('Cost $');
    expect(screen.getByRole('navigation', { name: 'Main sections' })).toBeInTheDocument();
    expect(
      screen.getByText('Change an ingredient’s price — and see how your profit changes.'),
    ).toBeInTheDocument();
  });

  it('home greets by name and shows the margin on the card', async () => {
    const db = getDb();
    const repo = repositories(db);
    const settings = await repo.settings.update({
      onboardingDone: true,
      hourlyRate: '15',
      userName: 'Anna',
    });
    const cake = await repo.recipes.createFromTemplate('cake', 'en', settings);
    for (const ing of await repo.ingredients.list()) {
      await repo.ingredients.update(ing.id, { purchasePrice: '1' });
    }
    await repo.recipes.update(cake.id, { currentPrice: '100' });

    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hi, Anna!' })).toBeInTheDocument();
    const card = await screen.findByRole('link', { name: /Chocolate cake/ });
    expect(card).toHaveTextContent(/Margin \d/);
    expect(card).toHaveTextContent('$100.00');
  });

  it('home shows an empty state with one action when there are no products', async () => {
    await repositories(getDb()).settings.update({ onboardingDone: true });
    render(<App />);
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New product' })).toBeInTheDocument();
  });
});
