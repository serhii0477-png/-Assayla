import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';
import { getDb, initDatabase, repositories, type RecipeRecord } from '../../data';
import i18n, { initI18n } from '../../i18n';

async function seed() {
  const db = getDb();
  const repo = repositories(db);
  const flour = await repo.ingredients.create({
    name: 'Flour',
    kind: 'food',
    purchaseQty: '1000',
    purchaseUnit: 'g',
    purchasePrice: '2.00',
  });
  const sugar = await repo.ingredients.create({
    name: 'Sugar',
    kind: 'food',
    purchaseQty: '500',
    purchaseUnit: 'g',
    purchasePrice: '1.50',
  });
  // Make sugar "old".
  await db.ingredients.update(sugar.id, { updatedAt: '2026-01-01T00:00:00.000Z' });
  const product = (
    name: string,
    grams: string,
  ): Omit<RecipeRecord, 'id' | 'createdAt' | 'updatedAt'> => ({
    name,
    kind: 'food',
    yieldQty: '1',
    yieldUnit: 'pcs',
    lines: [{ id: 'l', kind: 'ingredient', refId: flour.id, qty: grams, unit: 'g' }],
    packaging: [],
    activeMinutes: '0',
    hiddenTimePct: 0,
    utilitiesPerBatch: '0',
    overheadPct: 0,
    currentPrice: '5',
  });
  await repo.recipes.create(product('Bread', '500'));
  await repo.recipes.create(product('Cookies', '200'));
  await repo.recipes.create(product('Pie', '300'));
  return { flour, sugar };
}

async function openIngredients() {
  window.location.hash = '#/ingredients';
  render(<App />);
  await screen.findByRole('heading', { level: 1, name: 'Ingredients' });
  await screen.findByRole('button', { name: /Flour/ });
}

describe('Ingredients & price impact (M5)', () => {
  beforeEach(async () => {
    const db = getDb();
    await Promise.all([
      db.settings.clear(),
      db.recipes.clear(),
      db.ingredients.clear(),
      db.channels.clear(),
    ]);
    await initDatabase(db, 'en-US', 'en');
    await repositories(db).settings.update({ onboardingDone: true });
    initI18n('en');
    await i18n.changeLanguage('en');
  });

  it('lists price per kg, searches and sorts "not updated for a while"', async () => {
    const user = userEvent.setup();
    await seed();
    await openIngredients();
    expect(screen.getByRole('button', { name: /Flour/ })).toHaveTextContent('$2.00 / kg');
    expect(screen.getByRole('button', { name: /Sugar/ })).toHaveTextContent('$3.00 / kg');

    await user.type(screen.getByLabelText('Search ingredients'), 'sug');
    expect(screen.queryByRole('button', { name: /Flour/ })).toBeNull();
    await user.clear(screen.getByLabelText('Search ingredients'));

    await user.click(screen.getByRole('radio', { name: 'Not updated for a while' }));
    const items = screen.getAllByRole('button', { name: /(Flour|Sugar)/ });
    expect(items[0]).toHaveTextContent('Sugar');
  });

  it('a flour price change shows its impact on three products; updates and badges', async () => {
    const user = userEvent.setup();
    await seed();
    await openIngredients();
    await user.click(screen.getByRole('button', { name: /Flour/ }));
    const price = await screen.findByLabelText('Pack price');
    await user.clear(price);
    await user.type(price, '4{Enter}');

    const sheet = await screen.findByRole('dialog', { name: 'Price change impact' });
    expect(within(sheet).getByText('This change affects 3 products.')).toBeInTheDocument();
    const rows = within(sheet).getByTestId('impact-rows');
    // Bread: 500 g flour 1.00 → 2.00; margin at 5: 80% → 60%; price for 30%: 2.86
    expect(rows).toHaveTextContent('Cost $1.00 → $2.00');
    expect(rows).toHaveTextContent('Margin 80% → 60%');
    expect(rows).toHaveTextContent('Price for a 30% margin: $2.86');

    await user.click(within(sheet).getByRole('button', { name: 'Set price $2.86' }));
    expect(await within(sheet).findByText('Price updated')).toBeInTheDocument();
    const bread = (await getDb().recipes.toArray()).find((r) => r.name === 'Bread');
    expect(bread?.currentPrice).toBe('2.86');
    expect(bread?.priceAlert).toBeUndefined();

    await user.click(within(sheet).getByRole('button', { name: 'Close' }));
    // Home: the two products not updated still show "Prices changed".
    await user.click(screen.getByRole('link', { name: 'Products' }));
    await screen.findByRole('heading', { name: 'Products' });
    await waitFor(() => expect(screen.getAllByText('Prices changed')).toHaveLength(2));
  });

  it('"Apply" sets the new price on every affected product', async () => {
    const user = userEvent.setup();
    const { flour } = await seed();
    await openIngredients();
    await user.click(screen.getByRole('button', { name: /Flour/ }));
    const price = await screen.findByLabelText('Pack price');
    await user.clear(price);
    await user.type(price, '4{Enter}');
    const sheet = await screen.findByRole('dialog', { name: 'Price change impact' });
    await user.click(within(sheet).getByRole('button', { name: 'Apply new prices (3)' }));
    await waitFor(async () => {
      const all = await getDb().recipes.toArray();
      expect(all.map((r) => r.currentPrice).sort()).toEqual(['1.14', '1.71', '2.86']);
      expect(all.every((r) => !r.priceAlert)).toBe(true);
    });
    expect((await getDb().ingredients.get(flour.id))?.priceHistory).toHaveLength(2);
  });

  it('sequential update: new price, "same price", finish → impact', async () => {
    const user = userEvent.setup();
    const { sugar } = await seed();
    await openIngredients();
    await user.click(screen.getByRole('button', { name: 'Update prices' }));
    // Oldest first: sugar.
    expect(
      await screen.findByRole('heading', { name: 'Sugar — how much does a pack cost?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Same price' }));
    expect(((await getDb().ingredients.get(sugar.id))?.updatedAt ?? '') > '2026-01-01').toBe(true);

    expect(
      await screen.findByRole('heading', { name: 'Flour — how much does a pack cost?' }),
    ).toBeInTheDocument();
    const price = screen.getByLabelText('Pack price');
    await user.clear(price);
    await user.type(price, '3');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    const sheet = await screen.findByRole('dialog', { name: 'Price change impact' });
    expect(within(sheet).getByText('This change affects 3 products.')).toBeInTheDocument();
  });

  it('"How much does a cup weigh?" stores the density', async () => {
    const user = userEvent.setup();
    const { flour } = await seed();
    await openIngredients();
    await user.click(screen.getByRole('button', { name: /Flour/ }));
    const cup = await screen.findByLabelText('How much does a cup (240 ml) weigh?');
    await user.type(cup, '120{Enter}');
    await waitFor(async () =>
      expect((await getDb().ingredients.get(flour.id))?.densityGPerMl).toBe('0.5'),
    );
  });
});
