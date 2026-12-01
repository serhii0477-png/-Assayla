import { expect, test } from '@playwright/test';
import { pickTemplate } from './pick';

/**
 * v1.0.1: price per kg / per portion (result, card) and pasting a whole recipe at once.
 * Cake: every pack 50 грн, 150 грн/h.
 */
test('sell by weight and by the slice; paste a whole recipe', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Почати' }).click();
  await pickTemplate(page, 'Торти й десерти', 'Шоколадний торт');
  for (let step = 1; step <= 8; step++) {
    await expect(page.getByText(`${step} з 8`)).toBeVisible();
    await page.getByLabel('Ціна', { exact: true }).fill('50');
    await page.getByRole('button', { name: 'Далі' }).click();
  }
  await page.getByLabel('Бажана оплата за годину').fill('150');
  await page.getByRole('button', { name: 'Показати результат' }).click();
  await expect(page.getByTestId('recommended-price')).toBeVisible();

  // 1. Weight and portions → price per kg and per portion next to the price.
  await page.getByRole('button', { name: /Продаєте на вагу чи шматочками/ }).click();
  await expect(page.getByText(/Усі складники ≈ [\d\s ]+ г на виріб/)).toBeVisible();
  await page.getByLabel('Вага одного виробу').fill('1200');
  await page.getByLabel('Вага одного виробу').press('Enter');
  await page.getByLabel('Порцій в одному виробі').fill('12');
  await page.getByLabel('Порцій в одному виробі').press('Enter');
  const per = page.getByTestId('recommended-price-per');
  await expect(per).toContainText('за кг');
  await expect(per).toContainText('за порцію');
  await page.getByLabel('Ваша поточна ціна').fill('1200');
  await expect(page.getByTestId('current-per')).toHaveText(
    '1 000,00 грн за кг · 100,00 грн за порцію',
  );
  await page.getByRole('button', { name: 'Зберегти виріб' }).click();

  // The customer card can show the price per kg.
  await page.getByRole('link', { name: /Шоколадний торт/ }).click();
  await page.getByRole('button', { name: 'Поділитися карткою' }).click();
  await page.getByText('За кг', { exact: true }).click();
  await expect(page.getByTestId('card')).toContainText('1 000,00 грн / кг');
  await page.getByText('За порцію', { exact: true }).click();
  await expect(page.getByTestId('card')).toContainText('100,00 грн / порція');
  await page.goBack();

  // 2. Paste a whole recipe: headings are skipped, everything else is added at once.
  await page.getByRole('button', { name: 'Додати складник' }).click();
  const sheet = page.getByRole('dialog', { name: 'Додати складник' });
  await sheet
    .getByLabel('Складник і кількість')
    .fill('Для прикраси:\n- 100 г родзинок\n• Мак — 20 г\n2) 50 г кунжуту');
  const preview = sheet.getByTestId('batch-preview');
  await expect(preview).toContainText('Розпізнано 3 складники');
  await expect(preview).toContainText('Для прикраси: — пропущено');
  await sheet.getByRole('button', { name: 'Додати 3 складники' }).click();
  await expect(sheet).toBeHidden();
  for (const line of ['100 г Родзинки', '20 г Мак', '50 г Кунжут']) {
    await expect(page.getByRole('button', { name: new RegExp(`^${line}`) })).toBeVisible();
  }
});
