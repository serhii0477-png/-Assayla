import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';
import { resetSession } from '../../app/session';
import { getDb, initDatabase, repositories } from '../../data';
import i18n, { initI18n } from '../../i18n';

describe('Settings → Confirm', () => {
  beforeEach(async () => {
    const db = getDb();
    await Promise.all([db.settings.clear(), db.recipes.clear(), db.ingredients.clear()]);
    await initDatabase(db, 'en-US', 'en');
    initI18n('en');
    await i18n.changeLanguage('en');
    resetSession();
    await repositories(db).settings.update({ onboardingDone: true, hourlyRate: '15' });
    window.location.hash = '#/settings';
  });

  it('saves the field being typed in, says so and goes back to Products', async () => {
    const user = userEvent.setup();
    render(<App />);
    const rate = await screen.findByLabelText('Pay you want per hour');
    await user.clear(rate);
    await user.type(rate, '22');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Changes saved ✓')).toBeInTheDocument();
    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect((await getDb().settings.get('app'))?.hourlyRate).toBe('22');
  });

  it('an invalid number is not "confirmed": the field is pointed out instead', async () => {
    const user = userEvent.setup();
    render(<App />);
    const margin = await screen.findByLabelText('Target margin');
    await user.clear(margin);
    await user.type(margin, '120');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText(/Check the highlighted field/)).toBeInTheDocument();
    expect(window.location.hash).toBe('#/settings');
    expect(margin).toHaveFocus();
  });
});
