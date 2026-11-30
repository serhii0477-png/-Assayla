import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';
import { resetSession } from '../../app/session';
import { getDb, initDatabase, repositories } from '../../data';
import i18n, { initI18n } from '../../i18n';

async function setup(onPicker = true) {
  const db = getDb();
  await Promise.all([db.settings.clear(), db.recipes.clear(), db.ingredients.clear()]);
  await initDatabase(db, 'uk-UA', 'uk');
  initI18n('uk');
  await i18n.changeLanguage('uk');
  resetSession();
  const repo = repositories(db);
  await repo.settings.update({ onboardingDone: true, hourlyRate: '150', homeHintDismissed: true });
  window.location.hash = onPicker ? '#/start' : '#/';
  return { db, repo };
}

describe('"What do you make?" — folded sections, search, own tiles', () => {
  beforeEach(() => setup());

  it('sections start folded; a tap opens the picture tiles; a tile creates the product', async () => {
    const user = userEvent.setup();
    render(<App />);
    const holiday = await screen.findByRole('button', { name: /Святкове й сезонне/ });
    expect(holiday).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Паска' })).toBeNull();
    expect(screen.getAllByRole('button', { expanded: false })).toHaveLength(12);

    await user.click(holiday);
    expect(holiday).toHaveAttribute('aria-expanded', 'true');
    expect(holiday).toHaveTextContent('7 виробів');
    await user.click(screen.getByRole('button', { name: 'Паска' }));
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/p\/[\w-]+\/prices$/));
    const recipes = await getDb().recipes.toArray();
    expect(recipes.map((r) => r.name)).toEqual(['Паска']);
    expect(recipes[0]?.templateKey).toBe('paska');
  });

  it('quick search finds tiles in any section; nothing found → "Create «…»"', async () => {
    const user = userEvent.setup();
    render(<App />);
    const search = await screen.findByRole('searchbox', { name: 'Знайти виріб' });
    await user.type(search, 'олів');
    expect(await screen.findByRole('status')).toHaveTextContent('Знайдено 1');
    expect(screen.getByRole('button', { name: 'Олів’є' })).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'Торт Наполеон');
    expect(screen.getByRole('button', { name: 'Наполеон' })).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'Кекс бабусин');
    expect(screen.getByRole('status')).toHaveTextContent('нічого не знайдено');
    await user.click(screen.getByRole('button', { name: 'Створити «Кекс бабусин»' }));
    await waitFor(async () =>
      expect((await getDb().recipes.toArray()).map((r) => r.name)).toEqual(['Кекс бабусин']),
    );
  });

  it('adds your own tile to a section (picture, colour, based on your product) and uses it', async () => {
    const { repo } = await setup();
    const settings = await repo.settings.update({});
    const mine = await repo.recipes.createFromTemplate('cake', 'uk', settings);
    await repo.recipes.update(mine.id, { name: 'Мій торт', currentPrice: '700' });
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: /Подарункові набори/ }));
    await user.click(screen.getByRole('button', { name: 'Свій виріб' }));
    const sheet = await screen.findByRole('dialog', { name: 'Свій виріб' });
    await user.type(within(sheet).getByLabelText('Назва'), 'Торт у подарунковій коробці');
    await user.click(within(sheet).getByRole('radio', { name: 'Подарунок' }));
    await user.click(within(sheet).getByRole('radio', { name: 'М’ятний' }));
    await user.selectOptions(within(sheet).getByLabelText('Почати з'), 'Мій торт');
    await user.click(within(sheet).getByRole('button', { name: 'Додати в розділ' }));

    const own = await screen.findByRole('button', { name: /Торт у подарунковій коробці/ });
    expect(own).toHaveTextContent('Ваш');
    const saved = (await repo.settings.get())?.pickerItems;
    expect(saved).toHaveLength(1);
    expect(saved?.[0]).toMatchObject({
      group: 'gifts',
      look: { illustration: 'gift', tone: 'mint' },
      sourceRecipeId: mine.id,
    });

    await user.click(own);
    await waitFor(async () => expect(await getDb().recipes.count()).toBe(2));
    const copy = (await getDb().recipes.toArray()).find((r) => r.id !== mine.id);
    expect(copy).toMatchObject({
      name: 'Торт у подарунковій коробці',
      look: { illustration: 'gift', tone: 'mint' },
      currentPrice: '700',
    });
    expect(copy?.lines).toHaveLength(mine.lines.length);
  });

  it('edit mode: rename a tile and change its picture; hide another and bring it back', async () => {
    const { repo } = await setup();
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: /Святкове й сезонне/ }));
    await user.click(screen.getByRole('button', { name: 'Змінити плитки' }));
    await user.click(screen.getByRole('button', { name: 'Змінити: Паска' }));
    let sheet = await screen.findByRole('dialog', { name: 'Змінити плитку' });
    const name = within(sheet).getByLabelText('Назва');
    await user.clear(name);
    await user.type(name, 'Паска бабусина');
    await user.click(within(sheet).getByRole('radio', { name: 'Хліб' }));
    await user.click(within(sheet).getByRole('button', { name: 'Зберегти' }));
    await waitFor(async () =>
      expect((await repo.settings.get())?.pickerEdits?.paska).toEqual({
        name: 'Паска бабусина',
        look: { illustration: 'bread', tone: 'butter' },
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Змінити: Кутя' }));
    sheet = await screen.findByRole('dialog', { name: 'Змінити плитку' });
    await user.click(within(sheet).getByRole('button', { name: 'Сховати з розділу' }));
    expect(await screen.findByText('Сховано: 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Змінити: Кутя' }));
    sheet = await screen.findByRole('dialog', { name: 'Змінити плитку' });
    await user.click(within(sheet).getByRole('button', { name: 'Показати знову' }));
    await waitFor(async () =>
      expect((await repo.settings.get())?.pickerEdits?.kutia).toBeUndefined(),
    );

    // Done editing: a tap makes the product with the new name and picture.
    await user.click(screen.getByRole('button', { name: 'Готово' }));
    await user.click(screen.getByRole('button', { name: 'Паска бабусина' }));
    await waitFor(async () =>
      expect(await getDb().recipes.toArray()).toEqual([
        expect.objectContaining({
          name: 'Паска бабусина',
          templateKey: 'paska',
          look: { illustration: 'bread', tone: 'butter' },
        }),
      ]),
    );
  });
});

describe('Home: tiles (3 sizes), list, table', () => {
  it('switches views and tile sizes and remembers them', async () => {
    const { repo } = await setup(false);
    const settings = await repo.settings.update({});
    await repo.recipes.createFromTemplate('cake', 'uk', settings);
    await repo.recipes.createFromTemplate('borscht', 'uk', settings);
    const user = userEvent.setup();
    render(<App />);
    const products = await screen.findByTestId('home-products');
    expect(products).toHaveAttribute('data-view', 'tiles');
    expect(products).toHaveAttribute('data-size', 'm');

    await user.click(screen.getByRole('button', { name: 'Більші плитки' }));
    await waitFor(() =>
      expect(screen.getByTestId('home-products')).toHaveAttribute('data-size', 'l'),
    );
    expect(screen.getByRole('button', { name: 'Більші плитки' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Менші плитки' }));
    await user.click(screen.getByRole('button', { name: 'Менші плитки' }));
    await waitFor(() =>
      expect(screen.getByTestId('home-products')).toHaveAttribute('data-size', 's'),
    );

    await user.click(screen.getByRole('button', { name: 'Список' }));
    await waitFor(() =>
      expect(screen.getByTestId('home-products')).toHaveAttribute('data-view', 'list'),
    );
    expect(screen.getByRole('button', { name: 'Список' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Менші плитки' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Таблиця' }));
    const table = await screen.findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Виріб', 'Собівартість', 'Ціна', 'Маржа']);
    expect(within(table).getByRole('link', { name: /Борщ/ })).toBeInTheDocument();
    expect(await repo.settings.get()).toMatchObject({ homeView: 'table', homeTileSize: 's' });
  });
});
