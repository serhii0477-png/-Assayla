import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import App from '../../App';
import { resetSession } from '../../app/session';
import { getDb, getTemplate, initDatabase, repositories } from '../../data';
import i18n, { initI18n } from '../../i18n';

it('"Suggest ingredients": nothing ticked; the person picks two and adds them (no prices)', async () => {
  const db = getDb();
  await Promise.all([db.settings.clear(), db.recipes.clear(), db.ingredients.clear()]);
  await initDatabase(db, 'uk-UA', 'uk');
  initI18n('uk');
  await i18n.changeLanguage('uk');
  resetSession();
  const repo = repositories(db);
  const settings = await repo.settings.update({ onboardingDone: true, hourlyRate: '150' });
  const cake = await repo.recipes.createFromTemplate('cake', 'uk', settings);
  // The person removed two lines of the template.
  await repo.recipes.update(cake.id, { lines: cake.lines.slice(2) });
  window.location.hash = `#/p/${cake.id}`;
  const user = userEvent.setup();
  render(<App />);

  await user.click(await screen.findByText('Склад', { exact: true }));
  await user.click(screen.getByRole('button', { name: 'Підказати складники' }));
  const sheet = await screen.findByRole('dialog', { name: 'Що ще додати?' });
  const boxes = within(sheet).getAllByRole('checkbox');
  expect(boxes.length).toBeGreaterThanOrEqual(2);
  for (const box of boxes) expect(box).not.toBeChecked();
  const add = within(sheet).getByRole('button', { name: /Додати вибране/ });
  expect(add).toBeDisabled();

  const template = getTemplate('cake');
  const removed = template?.lines.slice(0, 2) ?? [];
  // The two removed ones are suggested first, with the template amounts ("як у «Шоколадний торт»").
  const first = within(sheet).getAllByRole('listitem').slice(0, 2);
  for (const li of first) expect(li).toHaveTextContent('як у «Шоколадний торт»');
  await user.click(boxes[0] as HTMLElement);
  await user.click(boxes[1] as HTMLElement);
  await user.click(within(sheet).getByRole('button', { name: 'Додати вибране: 2' }));

  expect(await screen.findByText(/Додано: 2\./)).toBeInTheDocument();
  const after = await db.recipes.get(cake.id);
  expect(after?.lines).toHaveLength(cake.lines.length);
  const seeds = await Promise.all(
    (after?.lines ?? [])
      .slice(-2)
      .map(async (l) =>
        l.kind === 'ingredient' ? (await db.ingredients.get(l.refId))?.seedKey : undefined,
      ),
  );
  expect(seeds.sort()).toEqual(removed.map((l) => l.seedKey).sort());
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Що ще додати?' })).toBeNull());
});
