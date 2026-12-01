import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';
import { getDb, initDatabase, loadCalcContext, repositories } from '../../data';
import { analyzeRecipe, hiddenCosts } from '../../domain';
import i18n, { initI18n } from '../../i18n';
import { formatMoney, formatPercent } from '../../ui/format';

const LOCALE = 'en-US';

/** Reference cake from TZ §5, built through the repositories (USD, 15/h, box 1.20, utilities 1.00). */
async function seedReferenceCake(): Promise<string> {
  const db = getDb();
  const repo = repositories(db);
  const mk = (name: string, qty: string, unit: 'g' | 'pcs', price: string) =>
    repo.ingredients.create({
      name,
      kind: 'food',
      purchaseQty: qty,
      purchaseUnit: unit,
      purchasePrice: price,
    });
  const flour = await mk('Flour', '1000', 'g', '2.00');
  const sugar = await mk('Sugar', '1000', 'g', '1.50');
  const butter = await mk('Butter', '200', 'g', '3.00');
  const eggs = await mk('Eggs', '10', 'pcs', '3.00');
  const cocoa = await mk('Cocoa', '100', 'g', '4.00');
  const line = (id: string, refId: string, qty: string, unit: 'g' | 'pcs') => ({
    id,
    kind: 'ingredient' as const,
    refId,
    qty,
    unit,
  });
  const cake = await repo.recipes.create({
    name: 'Chocolate cake',
    kind: 'food',
    yieldQty: '1',
    yieldUnit: 'pcs',
    lines: [
      line('a', flour.id, '300', 'g'),
      line('b', sugar.id, '250', 'g'),
      line('c', butter.id, '200', 'g'),
      line('d', eggs.id, '4', 'pcs'),
      line('e', cocoa.id, '50', 'g'),
    ],
    packaging: [{ id: 'box', kind: 'custom', label: 'Box', cost: '1.20' }],
    activeMinutes: '90',
    hiddenTimePct: 0,
    utilitiesPerBatch: '1.00',
    overheadPct: 0,
    currentPrice: '30',
  });
  return cake.id;
}

async function openProduct(id: string) {
  window.location.hash = `#/p/${id}`;
  render(<App />);
  await screen.findByRole('heading', { level: 1, name: 'Chocolate cake' });
  // Wait for live data (ingredient names, what-if) before interacting.
  await screen.findByRole('button', { name: /Cocoa/ });
  await screen.findByTestId('what-if');
}

describe('Product editor (M4)', () => {
  beforeEach(async () => {
    const db = getDb();
    await Promise.all([
      db.settings.clear(),
      db.recipes.clear(),
      db.ingredients.clear(),
      db.channels.clear(),
    ]);
    await initDatabase(db, LOCALE, 'en');
    await repositories(db).settings.update({ onboardingDone: true, hourlyRate: '15' });
    initI18n('en');
    await i18n.changeLanguage('en');
  });

  it('shows exactly the engine numbers (TZ reference cake)', async () => {
    const id = await seedReferenceCake();
    await openProduct(id);
    const ctx = await loadCalcContext(getDb());
    const a = analyzeRecipe(id, ctx);
    if (!a.ok || !a.recommended.ok || !a.current?.hourlyPay) throw new Error('expected analysis');
    const money = (v: Parameters<typeof formatMoney>[0]) => formatMoney(v, 'USD', LOCALE);

    await waitFor(() =>
      expect(screen.getByTestId('unit-cost')).toHaveTextContent(money(a.cost.unitCost)),
    );
    expect(screen.getByTestId('unit-cost')).toHaveTextContent('$31.88');
    expect(screen.getByTestId('recommended-price')).toHaveTextContent('$45.54');
    expect(screen.getByTestId('hourly-pay')).toHaveTextContent('$13.75');
    expect(screen.getAllByText('Losing money').length).toBeGreaterThan(0);
    expect(screen.getByText('Margin -6.3%')).toBeInTheDocument();
    expect(screen.getByText('Your hour costs more than you earn.')).toBeInTheDocument();

    // Feature 3: hidden costs share = (box 1.20 + utilities 1.00) / 31.875
    expect(screen.getByTestId('hidden-share')).toHaveTextContent(
      formatPercent(hiddenCosts(a.cost).share, LOCALE),
    );
    expect(screen.getByTestId('hidden-share')).toHaveTextContent('6.9%');
  });

  it('adds an ingredient by typing a line; an unreadable line opens a manual form', async () => {
    const user = userEvent.setup();
    const id = await seedReferenceCake();
    await openProduct(id);

    await user.click(screen.getByRole('button', { name: 'Add ingredient' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add ingredient' });
    const input = within(dialog).getByLabelText('Ingredient and amount');

    await user.type(input, 'a few drops of vanilla');
    expect(within(dialog).getByText('I couldn’t read that — fill it in here:')).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, '2 cups milk');
    expect(within(dialog).getByTestId('recognized-line')).toHaveTextContent('2 cup · Milk · ?');
    await user.type(within(dialog).getByLabelText('Price'), '1.20');
    // milk: 2 × 240 ml of 1000 ml at 1.20
    expect(within(dialog).getByTestId('recognized-line')).toHaveTextContent('$0.58');
    await user.keyboard('{Enter}');

    await waitFor(async () => expect((await getDb().recipes.get(id))?.lines).toHaveLength(6));
    const milk = (await getDb().ingredients.toArray()).find((i) => i.seedKey === 'milk');
    expect(milk?.purchasePrice).toBe('1.2');
    expect(within(dialog).getByLabelText('Ingredient and amount')).toHaveValue('');
  });

  it('removes a line with Undo for 5 seconds', async () => {
    const user = userEvent.setup();
    const id = await seedReferenceCake();
    await openProduct(id);
    await user.click(screen.getByRole('button', { name: /Cocoa/ }));
    await user.click(await screen.findByRole('button', { name: 'Remove from product' }));
    await waitFor(async () => expect((await getDb().recipes.get(id))?.lines).toHaveLength(4));
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect((await getDb().recipes.get(id))?.lines).toHaveLength(5));
  });

  it('what-if: 10% discount on 30 changes price and profit, nothing saved', async () => {
    const id = await seedReferenceCake();
    await openProduct(id);
    const slider = screen.getByLabelText('Discount to the customer');
    act(() => {
      fireEvent.change(slider, { target: { value: '10' } });
    });
    const table = screen.getByTestId('what-if');
    expect(table).toHaveTextContent('$27.00');
    expect(table).toHaveTextContent('-$4.88'); // 27 − 31.875
    expect((await getDb().recipes.get(id))?.currentPrice).toBe('30');
  });

  it('checklist switches add utilities and delivery and change the cost', async () => {
    const user = userEvent.setup();
    const id = await seedReferenceCake();
    await openProduct(id);
    await user.click(screen.getByRole('switch', { name: 'Delivery' }));
    const field = await screen.findByLabelText('Delivery cost per item');
    await user.type(field, '2{Enter}');
    await waitFor(() => expect(screen.getByTestId('unit-cost')).toHaveTextContent('$33.88'));
    await user.click(screen.getByRole('switch', { name: 'Shopping and cleaning (+15% time)' }));
    // + 13.5 min × 15/h = 3.375
    await waitFor(() => expect(screen.getByTestId('unit-cost')).toHaveTextContent('$37.25'));
  });

  it('scale ×2 shows the shopping list; duplicate and delete with undo', async () => {
    const user = userEvent.setup();
    const id = await seedReferenceCake();
    await openProduct(id);

    await user.click(screen.getByRole('button', { name: 'More actions' }));
    await user.click(screen.getByRole('button', { name: 'Make more & shopping list' }));
    const list = await screen.findByTestId('shopping-list');
    expect(list).toHaveTextContent('Butter: 400 g (2 packs) — $6.00');
    expect(screen.getByText('Total: $16.75')).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('dialog', { name: 'Make more' })).getByRole('button', {
        name: 'Done',
      }),
    );

    await user.click(screen.getByRole('button', { name: 'More actions' }));
    await user.click(screen.getByRole('button', { name: 'Duplicate' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Chocolate cake (copy)' }),
    ).toBeInTheDocument();
    expect(await getDb().recipes.count()).toBe(2);

    await user.click(screen.getByRole('button', { name: 'More actions' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete “Chocolate cake (copy)”?' });
    await user.click(within(ask).getByRole('button', { name: 'Only the product' }));
    expect(await screen.findByRole('heading', { name: 'Hi!' })).toBeInTheDocument();
    expect(await getDb().recipes.count()).toBe(1);
    expect(await getDb().ingredients.count()).toBe(5); // prices stay for the other product
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect(await getDb().recipes.count()).toBe(2));
  });

  it('delete "product and its ingredients": its own ingredients go too, shared ones stay; Undo brings all back', async () => {
    const db = getDb();
    const repo = repositories(db);
    const id = await seedReferenceCake();
    // A second product shares flour and sugar; the cake alone uses butter, eggs, cocoa.
    const all = await db.ingredients.toArray();
    const flour = all.find((i) => i.name === 'Flour');
    const sugar = all.find((i) => i.name === 'Sugar');
    if (!flour || !sugar) throw new Error('seed');
    await repo.recipes.create({
      name: 'Cookies',
      kind: 'food',
      yieldQty: '10',
      yieldUnit: 'pcs',
      lines: [
        { id: 'x1', kind: 'ingredient', refId: flour.id, qty: '200', unit: 'g' },
        { id: 'x2', kind: 'ingredient', refId: sugar.id, qty: '100', unit: 'g' },
      ],
      packaging: [],
      activeMinutes: '30',
      hiddenTimePct: 0,
      utilitiesPerBatch: '0',
      overheadPct: 0,
    });
    const user = userEvent.setup();
    await openProduct(id);
    await user.click(await screen.findByRole('button', { name: 'More actions' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete “Chocolate cake”?' });
    expect(ask).toHaveTextContent('Ingredient prices stay');
    await user.click(within(ask).getByRole('button', { name: 'Product and its ingredients' }));
    expect(await screen.findByRole('heading', { name: 'Hi!' })).toBeInTheDocument();
    await waitFor(async () =>
      expect((await db.ingredients.toArray()).map((i) => i.name).sort()).toEqual([
        'Flour',
        'Sugar',
      ]),
    );
    expect(await db.recipes.count()).toBe(1);
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect(await db.ingredients.count()).toBe(5));
    expect(await db.recipes.count()).toBe(2);
  });
});
