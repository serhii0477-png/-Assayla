import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import i18n, { initI18n } from './i18n';

describe('App skeleton', () => {
  beforeEach(async () => {
    initI18n('en');
    await i18n.changeLanguage('en');
  });

  it('switches the interface between English and Ukrainian without reload', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Know what your work is really worth' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Українська' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Дізнайтесь, скільки реально коштує ваша робота',
      }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('uk');
  });

  it('applies theme and accent choices to the document root', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.dataset.theme).toBe('dark');

    await user.click(screen.getByRole('radio', { name: 'Blueberry' }));
    expect(document.documentElement.dataset.accent).toBe('blueberry');

    await user.click(screen.getByRole('radio', { name: 'System' }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('shows margin status as words, not colour only', () => {
    render(<App />);
    for (const word of ['Losing money', 'Careful', 'Good']) {
      expect(screen.getByText(word)).toBeInTheDocument();
    }
  });
});
