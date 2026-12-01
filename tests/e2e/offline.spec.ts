import { expect, test } from '@playwright/test';
import { pickTemplate } from './pick';

/**
 * TZ §10 offline: everything except buying and restoring Pro works without a network.
 * Every request that leaves the app's own origin is blocked and recorded; the full path —
 * template, prices, result, save, editing, ingredient price change, card export, backup — must
 * work and must not even try to reach the internet (no CDN, fonts, analytics or trackers).
 */
test('the whole app works with the internet blocked and never calls out', async ({
  page,
  baseURL,
}) => {
  const external: string[] = [];
  await page.route(
    (url) =>
      url.origin !== new URL(baseURL ?? 'http://localhost:4173').origin &&
      url.protocol.startsWith('http'),
    (route) => {
      external.push(route.request().url());
      return route.abort('internetdisconnected');
    },
  );
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Почати' }).click();
  await pickTemplate(page, 'Випічка', 'Печиво');
  await page.getByLabel('Ціна', { exact: true }).fill('48');
  await page.getByRole('button', { name: 'Далі' }).click();
  for (let step = 2; step <= 7; step++) {
    await expect(page.getByText(`${step} з 7`)).toBeVisible();
    await page.getByRole('button', { name: 'Пропустити', exact: true }).click();
  }
  await page.getByLabel('Бажана оплата за годину').fill('150');
  await page.getByRole('button', { name: 'Показати результат' }).click();
  await expect(page.getByTestId('recommended-price')).toBeVisible();
  await page.getByRole('button', { name: 'Зберегти виріб' }).click();

  // Ingredient price change → impact sheet.
  await page.getByRole('link', { name: 'Інгредієнти', exact: true }).click();
  await page.getByRole('button', { name: /Борошно пшеничне/ }).click();
  await page.getByLabel('Ціна', { exact: true }).fill('60');
  await page.getByLabel('Ціна', { exact: true }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'Вплив зміни цін' })).toBeVisible();
  await page.keyboard.press('Escape');

  // Card export (lazy-loaded exporter, inlined fonts and images).
  await page.getByRole('link', { name: 'Вироби', exact: true }).click();
  await page.getByRole('link', { name: /Печиво/ }).click();
  await page.getByRole('button', { name: 'Поділитися карткою' }).click();
  const [png] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Поділитися картинкою' }).click(),
  ]);
  expect(png.suggestedFilename()).toMatch(/\.png$/);

  // Backup to a file.
  await page.goto('/#/settings');
  const [backup] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Зберегти копію у файл' }).click(),
  ]);
  expect(backup.suggestedFilename()).toMatch(/\.json$/);

  expect(external, `requests outside the app:\n${external.join('\n')}`).toEqual([]);
});
