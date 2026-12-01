import { expect, test } from '@playwright/test';
import { pickTemplate } from './pick';

/** TZ M4: product editor — text entry, checklist, what-if, shopping list, duplicate, delete + undo. */
test('edit a product: type an ingredient, add hidden costs, try what-if, make ×2', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Почати' }).click();
  await pickTemplate(page, 'Випічка', 'Печиво');
  // Quick prices: flour 40 per 1 kg, rest skipped.
  await page.getByLabel('Ціна', { exact: true }).fill('40');
  await page.getByRole('button', { name: 'Далі' }).click();
  for (let i = 0; i < 6; i++)
    await page.getByRole('button', { name: 'Пропустити', exact: true }).click();
  await page.getByLabel('Бажана оплата за годину').fill('100');
  await page.getByRole('button', { name: 'Показати результат' }).click();
  await page.getByRole('button', { name: 'Зберегти виріб' }).click();

  await page.getByRole('link', { name: /Печиво/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Печиво' })).toBeVisible();
  const cost = page.getByTestId('unit-cost');
  const before = await cost.innerText();

  // Text entry (feature 4).
  await page.getByRole('button', { name: 'Додати складник' }).click();
  const dialog = page.getByRole('dialog', { name: 'Додати складник' });
  await dialog.getByLabel('Складник і кількість').fill('2 склянки молока');
  await expect(dialog.getByTestId('recognized-line')).toContainText('2 склянка · Молоко');
  await dialog.getByLabel('Ціна', { exact: true }).fill('45');
  await expect(dialog.getByTestId('recognized-line')).toContainText('22,50');
  await dialog.getByRole('button', { name: 'Додати' }).click();
  await dialog.getByRole('button', { name: 'Готово' }).click();
  await expect(page.getByRole('button', { name: /Молоко/ })).toBeVisible();
  await expect(cost).not.toHaveText(before);

  // Checklist (feature 3): utilities.
  await page.getByText('Витрати', { exact: true }).click();
  await page.getByRole('switch', { name: 'Енергія, газ, вода' }).click();
  await page.getByLabel('Енергія, газ, вода на партію').fill('30');
  await page.getByLabel('Енергія, газ, вода на партію').press('Enter');
  await expect(page.getByTestId('hidden-share')).toContainText('Приховані витрати');

  // What if (feature 5): nothing is saved.
  await page.getByText('Що, якщо?', { exact: true }).click();
  await page.getByLabel('Знижка клієнту').fill('20');
  await expect(page.getByTestId('what-if')).toBeVisible();

  // Make ×2 + shopping list (feature 6).
  await page.getByRole('button', { name: 'Інші дії' }).click();
  await page.getByRole('button', { name: 'Зробити більше й список закупівлі' }).click();
  await expect(page.getByTestId('shopping-list')).toContainText('Борошно пшеничне: 600 г');
  await page
    .getByRole('dialog', { name: 'Зробити більше' })
    .getByRole('button', { name: 'Готово' })
    .click();

  // Duplicate, then delete with undo.
  await page.getByRole('button', { name: 'Інші дії' }).click();
  await page.getByRole('button', { name: 'Дублювати' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Печиво (копія)' })).toBeVisible();
  await page.getByRole('button', { name: 'Інші дії' }).click();
  await page.getByRole('button', { name: 'Видалити' }).click();
  await page.getByRole('button', { name: 'Лише виріб' }).click();
  await expect(page.getByText('«Печиво (копія)» видалено')).toBeVisible();
  await page.getByRole('button', { name: 'Скасувати' }).click();
  await expect(page.getByRole('link', { name: /Печиво \(копія\)/ })).toBeVisible();
});
