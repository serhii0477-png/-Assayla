import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';
import { closePaywall } from '../../app/pro';
import { resetSession } from '../../app/session';
import { getDb, initDatabase, repositories } from '../../data';
import i18n, { initI18n } from '../../i18n';
import { analytics } from '../../services/analytics';
import { initBilling, isProActive, MockBilling, setBillingForTests } from '../../services/billing';

const DAY = 86_400_000;

describe('isProActive (7-day offline cache, TZ §8)', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  it.each([
    [{ active: true, checkedAt: '2026-11-29T00:00:00Z' }, true],
    [{ active: true, checkedAt: new Date(now - 7 * DAY).toISOString() }, true],
    [{ active: true, checkedAt: new Date(now - 7 * DAY - 1000).toISOString() }, false],
    [{ active: false, checkedAt: '2026-11-29T00:00:00Z' }, false],
    [{ active: true }, false],
    [undefined, false],
  ])('%j → %s', (entitlement, expected) => {
    expect(isProActive(entitlement, now)).toBe(expected);
  });
});

let billing: MockBilling;

async function setup(opts: { products?: number; firstResultSeen?: boolean } = {}) {
  const db = getDb();
  await Promise.all([
    db.settings.clear(),
    db.recipes.clear(),
    db.ingredients.clear(),
    db.channels.clear(),
    db.photos.clear(),
  ]);
  await initDatabase(db, 'en-US', 'en');
  const repo = repositories(db);
  const settings = await repo.settings.update({
    onboardingDone: true,
    firstResultSeen: opts.firstResultSeen ?? true,
    hourlyRate: '15',
  });
  for (let i = 0; i < (opts.products ?? 0); i++) {
    await repo.recipes.createFromTemplate(i % 2 ? 'cookies' : 'cake', 'en', settings);
  }
  billing = new MockBilling();
  setBillingForTests(billing);
  await initBilling();
  initI18n('en');
  await i18n.changeLanguage('en');
  resetSession();
  closePaywall();
}

function renderAt(hash: string) {
  window.location.hash = hash;
  return render(<App />);
}

describe('Free limits and paywall (M7)', () => {
  beforeEach(() => {
    analytics.log?.splice(0);
  });

  it('the 4th product opens the paywall; a mock purchase lifts the limit', async () => {
    const user = userEvent.setup();
    await setup({ products: 3 });
    renderAt('#/');
    await user.click(await screen.findByRole('button', { name: 'New product' }));

    const paywall = await screen.findByRole('dialog', {
      name: 'Know your price for every product',
    });
    expect(within(paywall).getByText('Free includes 3 products')).toBeInTheDocument();
    expect(within(paywall).getByText(/Demo mode/)).toBeInTheDocument();
    expect(within(paywall).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(
      within(paywall).getByText('The basic calculation always stays free.'),
    ).toBeInTheDocument();
    expect(analytics.log).toContainEqual({ name: 'paywall_viewed', trigger: 'product_limit' });

    // Yearly plan is preselected with the trial.
    expect(
      await within(paywall).findByText('7 days free, then the price below'),
    ).toBeInTheDocument();
    await user.click(within(paywall).getByRole('button', { name: 'Try for free' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /Know your price/ })).toBeNull(),
    );
    expect(analytics.log).toContainEqual({ name: 'trial_started' });
    await waitFor(async () =>
      expect((await getDb().settings.get('app'))?.proEntitlement.active).toBe(true),
    );

    await user.click(screen.getByRole('button', { name: 'New product' }));
    expect(
      await screen.findByRole('heading', { name: 'What are we working on?' }),
    ).toBeInTheDocument();
  });

  it('the paywall closes and the product limit holds; existing products keep working', async () => {
    const user = userEvent.setup();
    await setup({ products: 3 });
    renderAt('#/');
    await user.click(await screen.findByRole('button', { name: 'New product' }));
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: /Know your price/ })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Hi!' })).toBeInTheDocument();
    expect(await screen.findAllByRole('link', { name: /cake|Cookies/i })).toHaveLength(3);
  });

  it('never shows the paywall before the first result', async () => {
    const user = userEvent.setup();
    await setup({ products: 3, firstResultSeen: false });
    renderAt('#/');
    await user.click(await screen.findByRole('button', { name: 'New product' }));
    expect(screen.queryByRole('dialog', { name: /Know your price/ })).toBeNull();
  });

  it('card: PDF and logo are Pro; Free shows the mark and "Remove the mark" opens the paywall', async () => {
    const user = userEvent.setup();
    await setup({ products: 1 });
    const [cake] = await getDb().recipes.toArray();
    renderAt(`#/p/${cake!.id}/card`);
    expect(await screen.findByTestId('card-watermark')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    expect(await screen.findByText('PDF cards are in Pro')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Remove the Assayla mark' }));
    expect(
      await screen.findByText('Cards without the Assayla mark are in Pro'),
    ).toBeInTheDocument();

    // With Pro: no mark, no "remove" link.
    act(() => billing.set(true));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByTestId('card-watermark')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Remove the Assayla mark' })).toBeNull();
  });

  it('sub-recipes and channel comparison are Pro; with Pro they work', async () => {
    const user = userEvent.setup();
    await setup({ products: 2 });
    const all = await getDb().recipes.toArray();
    const cake = all.find((r) => r.templateKey === 'cake')!;
    renderAt(`#/p/${cake.id}`);
    await user.click(await screen.findByRole('button', { name: 'Add a part (Pro)' }));
    expect(await screen.findByText('Parts like cream or filling are in Pro')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));

    act(() => billing.set(true));
    await waitFor(async () =>
      expect((await getDb().settings.get('app'))?.proEntitlement.active).toBe(true),
    );
    await new Promise((r) => setTimeout(r, 50)); // let the live query re-render
    await user.click(screen.getByRole('button', { name: 'Add a part (Pro)' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add a part' });
    await user.click(within(sheet).getByRole('radio', { name: /Cookies/ }));
    await user.clear(within(sheet).getByLabelText('Amount'));
    await user.type(within(sheet).getByLabelText('Amount'), '2');
    await user.click(within(sheet).getByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('button', { name: /Cookies \(part\)/ })).toBeInTheDocument();
    const updated = await getDb().recipes.get(cake.id);
    expect(updated?.lines.at(-1)).toMatchObject({ kind: 'subrecipe', qty: '2', unit: 'pcs' });

    await user.click(screen.getByRole('button', { name: 'Compare channels (Pro)' }));
    const compare = await screen.findByTestId('channel-compare');
    expect(within(compare).getByText('No fee (direct sales)')).toBeInTheDocument();
    expect(within(compare).getByText('Marketplace')).toBeInTheDocument();
  });

  it('price history is Pro; Free sees a locked entry', async () => {
    const user = userEvent.setup();
    await setup({ products: 1 });
    const [flour] = (await getDb().ingredients.toArray()).filter(
      (i) => i.seedKey === 'flour_all_purpose',
    );
    await repositories(getDb()).ingredients.update(flour!.id, { purchasePrice: '2' });
    renderAt('#/ingredients');
    await user.click(await screen.findByRole('button', { name: /All-purpose flour/ }));
    await user.click(await screen.findByRole('button', { name: 'Price history (Pro)' }));
    expect(await screen.findByText('Price history is in Pro')).toBeInTheDocument();
  });

  it('a soft offer appears once after the 3rd saved result', async () => {
    const user = userEvent.setup();
    await setup({ products: 0 });
    await repositories(getDb()).settings.update({ resultsSaved: 2 });
    const s = (await getDb().settings.get('app'))!;
    const draft = await repositories(getDb()).recipes.createFromTemplate('cake', 'en', s);
    await repositories(getDb()).settings.update({ draftRecipeId: draft.id });
    renderAt(`#/p/${draft.id}/result`);
    await user.click(await screen.findByRole('button', { name: 'Save product' }));
    expect(await screen.findByText('You already priced 3 products — nice!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect((await getDb().settings.get('app'))?.softOfferShown).toBe(true);
  });

  it('Settings: restore purchases and the hidden test switch (mock)', async () => {
    const user = userEvent.setup();
    await setup();
    renderAt('#/settings');
    await user.click(await screen.findByRole('button', { name: 'Restore purchases' }));
    expect(await screen.findByText('No purchases found for this account.')).toBeInTheDocument();
    const version = screen.getByRole('button', { name: /Version/ });
    for (let i = 0; i < 5; i++) await user.click(version);
    await user.click(screen.getByRole('switch', { name: 'Test: Pro on' }));
    expect(await screen.findByRole('heading', { name: 'Pro is on' })).toBeInTheDocument();
  });
});
