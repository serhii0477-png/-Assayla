import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { resetSession } from '../../app/session';
import { getDb, initDatabase, repositories } from '../../data';
import i18n, { initI18n } from '../../i18n';
import type * as RemindersModule from '../../services/reminders';

// The phone parts (permission, alarm) are native; here they are replaced by spies.
const native = vi.hoisted(() => ({
  supported: true,
  granted: true,
  schedule: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../services/reminders', async (importOriginal) => {
  const real = await importOriginal<typeof RemindersModule>();
  return {
    ...real,
    remindersSupported: () => native.supported,
    requestReminderPermission: () => Promise.resolve(native.granted),
    scheduleReminder: native.schedule,
  };
});

async function setup(extra: Record<string, unknown> = {}) {
  const db = getDb();
  await Promise.all([db.settings.clear(), db.recipes.clear(), db.ingredients.clear()]);
  await initDatabase(db, 'en-US', 'en');
  initI18n('en');
  await i18n.changeLanguage('en');
  resetSession();
  window.location.hash = '#/';
  const repo = repositories(db);
  const settings = await repo.settings.update({ onboardingDone: true, hourlyRate: '15', ...extra });
  const cake = await repo.recipes.createFromTemplate('cake', 'en', settings);
  const cookies = await repo.recipes.createFromTemplate('cookies', 'en', settings);
  for (const ing of await repo.ingredients.list()) {
    await repo.ingredients.update(ing.id, { purchasePrice: '2' });
  }
  return { db, repo, cake, cookies };
}

describe('price-check reminders', () => {
  beforeEach(() => {
    native.supported = true;
    native.granted = true;
    native.schedule.mockClear();
  });

  it('Home asks once; "Remind me" turns on every 2 weeks and plans a reminder', async () => {
    const { db } = await setup({ homeHintDismissed: true });
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText('Prices in shops change')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remind me' }));
    await waitFor(async () => expect((await db.settings.get('app'))?.reminderEvery).toBe('2w'));
    await waitFor(() => expect(screen.queryByText('Prices in shops change')).toBeNull());
    await waitFor(() =>
      expect(native.schedule).toHaveBeenLastCalledWith(
        '2w',
        expect.objectContaining({
          title: 'Time to check prices',
          // Flour, sugar, butter and eggs are each in both products: ties go alphabetically.
          body: 'All-purpose flour, Butter, Egg — have prices changed? Updating takes a minute.',
        }),
        expect.any(Date),
      ),
    );
  });

  it('permission denied → stays off and says how to turn notifications on', async () => {
    native.granted = false;
    const { db } = await setup({ homeHintDismissed: true });
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Remind me' }));
    expect(await screen.findByText(/turn them on in the phone settings/)).toBeInTheDocument();
    const s = await db.settings.get('app');
    expect(s?.reminderEvery).toBe('off');
    expect(s?.reminderAsked).toBe(true);
  });

  it('Settings: the period switch moves to "Monthly" and plans a monthly reminder', async () => {
    const { db } = await setup({ homeHintDismissed: true, reminderAsked: true });
    window.location.hash = '#/settings';
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('radio', { name: 'Monthly' }));
    await waitFor(async () => expect((await db.settings.get('app'))?.reminderEvery).toBe('4w'));
    // The screen follows the database a moment later (live query).
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Monthly' })).toBeChecked());
    expect(await screen.findByText('Done — we’ll remind you in a month.')).toBeInTheDocument();
    await waitFor(() =>
      expect(native.schedule).toHaveBeenLastCalledWith('4w', expect.anything(), expect.any(Date)),
    );
  });

  it('not shown in the browser (no notifications there)', async () => {
    native.supported = false;
    await setup({ homeHintDismissed: true });
    render(<App />);
    await screen.findByRole('heading', { name: 'Hi!' });
    expect(screen.queryByText('Prices in shops change')).toBeNull();
  });
});

describe('30-day cost trend on Home', () => {
  it('flour 2 → 4 a month ago: shows the average rise and the product that moved most', async () => {
    const { db } = await setup({ homeHintDismissed: true, reminderAsked: true });
    const flour = (await db.ingredients.toArray()).find((i) => i.seedKey === 'flour_all_purpose');
    if (!flour) throw new Error('no flour');
    const old = new Date(Date.now() - 60 * 86_400_000).toISOString();
    await db.ingredients.update(flour.id, {
      purchasePrice: '4',
      priceHistory: [
        {
          date: old,
          purchasePrice: '2',
          purchaseQty: flour.purchaseQty,
          purchaseUnit: flour.purchaseUnit,
        },
        {
          date: new Date().toISOString(),
          purchasePrice: '4',
          purchaseQty: flour.purchaseQty,
          purchaseUnit: flour.purchaseUnit,
        },
      ],
    });
    render(<App />);
    const card = await screen.findByTestId('cost-trend');
    expect(card).toHaveTextContent(/In 30 days your costs rose by [\d.]+% on average\./);
    expect(card).toHaveTextContent(/Most: (Chocolate cake|Cookies) \+[\d.]+%/);
    expect(card).toHaveTextContent('Update prices');
  });
});
