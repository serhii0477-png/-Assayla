import { expect, test } from '@playwright/test';
import { pickTemplate } from './pick';

/** TZ M7: in Mock billing the limits and triggers work and a "purchase" lifts them. */
test('4th product → paywall → demo purchase → limit lifted', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Почати' }).click();
  await pickTemplate(page, 'Свічки, мило, декор', 'Мило з основи');
  const time = page.getByRole('heading', { name: 'Ваш час' });
  for (let i = 0; i < 10 && !(await time.isVisible()); i++) {
    await page.getByRole('button', { name: 'Пропустити', exact: true }).click();
    await page.waitForTimeout(100);
  }
  await page.getByLabel('Бажана оплата за годину').fill('100');
  await page.getByRole('button', { name: 'Показати результат' }).click();
  await page.getByRole('button', { name: 'Зберегти виріб' }).click();

  // Two duplicates → 3 products (the Free limit).
  for (let i = 0; i < 2; i++) {
    await page
      .getByRole('link', { name: /Мило з основи/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'Інші дії' }).click();
    await page.getByRole('button', { name: 'Дублювати' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /копія/ })).toBeVisible();
    await page.getByRole('button', { name: 'Вироби' }).click();
  }
  await expect(page.getByText('3 вироби')).toBeVisible();

  await page.getByRole('button', { name: 'Новий виріб' }).click();
  const paywall = page.getByRole('dialog', { name: 'Знайте свою ціну по всіх виробах' });
  await expect(paywall).toBeVisible();
  await expect(paywall.getByText('Безкоштовно — до 3 виробів')).toBeVisible();
  await expect(paywall.getByText(/Демо-режим/)).toBeVisible();
  await expect(paywall.getByRole('button', { name: 'Закрити' })).toBeVisible();
  await paywall.getByRole('button', { name: 'Спробувати безкоштовно' }).click();
  await expect(page.getByText('Pro увімкнено. Дякуємо!')).toBeVisible();

  await page.getByRole('button', { name: 'Новий виріб' }).click();
  await expect(page.getByRole('heading', { name: 'Над чим працюємо?' })).toBeVisible();
});
