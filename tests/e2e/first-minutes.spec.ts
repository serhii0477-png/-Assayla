import { expect, test, type Page } from '@playwright/test';
import { pickTemplate } from './pick';

/**
 * TZ M3 acceptance: a new user reaches the result screen (welcome → template → quick prices →
 * your time → result) and saves the product. Numbers are checked against the engine by hand:
 *
 *   flour 300/1000×48 = 14.40 · sugar 250/1000×52.5 = 13.125 · butter 200/200×95 = 95
 *   eggs 4/10×65 = 26 · cocoa 50/100×60 = 30 · cream 400/500×120 = 96 · baking powder 10/10×8 = 8
 *   ingredients = 282.525; labour 120 min × 1.15 = 2.3 h × 150 = 345 → cost 627.525 ≈ 627,53
 *   price at 30% = 896.46; at 600: margin −4.6%, pay (600 − 282.525) / 2.3 = 138.03 / h
 */

async function typePrice(page: Page, step: number, total: number, price: string) {
  await expect(page.getByText(`${step} з ${total}`)).toBeVisible();
  await page.getByLabel('Ціна', { exact: true }).fill(price);
  await page.getByRole('button', { name: 'Далі' }).click();
}

test('new user gets the first result and saves the product (uk)', async ({ page }) => {
  const started = Date.now();
  await page.goto('/');

  // 1. Welcome: detected language, currency and units; no sign-up.
  await expect(page.getByRole('heading', { name: /скільки реально коштує/ })).toBeVisible();
  await expect(page.getByText('Українська · UAH · Метрична')).toBeVisible();
  await page.getByLabel('Як до вас звертатися? (необов’язково)').fill('Оксано');
  await page.getByRole('button', { name: 'Почати' }).click();

  // 2. What do you make?
  await pickTemplate(page, 'Торти й десерти', 'Шоколадний торт');

  // 3. Quick prices: 8 items, one per screen. Comma decimals are accepted.
  await expect(page.getByText('1 з 8')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Борошно пшеничне — скільки коштує?' }),
  ).toBeVisible();
  const prices = ['48', '52,5', '95', '65', '60', '120', '8'];
  for (const [i, price] of prices.entries()) await typePrice(page, i + 1, 8, price);
  await expect(page.getByText('8 з 8')).toBeVisible();
  await page.getByRole('button', { name: 'Пропустити', exact: true }).click(); // cake box: skip

  // 4. Your time.
  await expect(page.getByRole('heading', { name: 'Ваш час' })).toBeVisible();
  await expect(page.getByLabel('Хвилин роботи', { exact: true })).toHaveValue('120');
  await page.getByLabel('Бажана оплата за годину').fill('150');
  await page.getByRole('button', { name: 'Показати результат' }).click();

  // 5. Result: three numbers, marked not final because the box has no price.
  await expect(page.getByRole('heading', { name: 'Шоколадний торт' })).toBeVisible();
  await expect(page.getByText('Немає ціни для: Коробка для торта.')).toBeVisible();
  await expect(page.getByTestId('unit-cost')).toContainText('627,53');
  await expect(page.getByTestId('recommended-price')).toContainText('896,46');
  await expect(page.getByTestId('hourly-pay')).toContainText('266,93');

  await page.getByLabel('Ваша поточна ціна').fill('600');
  const verdict = page.getByTestId('verdict');
  await expect(verdict).toContainText('У мінусі');
  await expect(verdict).toContainText('ви працюєте в мінус');
  await expect(verdict).toContainText('Ваша година коштує більше, ніж ви заробляєте.');
  await expect(page.getByTestId('hourly-pay')).toContainText('138,03');

  const seconds = (Date.now() - started) / 1000;
  test.info().annotations.push({ type: 'time-to-result', description: `${seconds.toFixed(1)} s` });

  // 6. Save → home with the hint and the product card.
  await page.getByRole('button', { name: 'Зберегти виріб' }).click();
  await expect(page.getByRole('heading', { name: 'Привіт, Оксано!' })).toBeVisible();
  await expect(
    page.getByText('Змініть ціну інгредієнта — і побачите, як зміниться прибуток.'),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /Шоколадний торт/ })).toContainText('627,53');

  // Data survives a reload.
  await page.reload();
  await expect(page.getByRole('link', { name: /Шоколадний торт/ })).toBeVisible();

  // Changing an ingredient price changes the product's cost.
  await page.getByRole('link', { name: 'Інгредієнти', exact: true }).click();
  await page.getByRole('button', { name: /Борошно пшеничне/ }).click();
  await page.getByLabel('Ціна', { exact: true }).fill('148');
  await page.getByLabel('Ціна', { exact: true }).press('Enter');
  // Price change impact (TZ §7 feature 2).
  const impact = page.getByRole('dialog', { name: 'Вплив зміни цін' });
  await expect(impact).toContainText('Собівартість 627,53 грн → 657,53 грн');
  await expect(impact).toContainText('Маржа -4,6% → -9,6%');
  await impact.getByRole('button', { name: 'Закрити', exact: true }).last().click();
  await page.getByRole('link', { name: 'Вироби', exact: true }).click();
  const card = page.getByRole('link', { name: /Шоколадний торт/ });
  await expect(card).toContainText('657,53');
  await expect(card).toContainText('Ціни змінилися');
});

test('skipping everything still shows an honest, not-final result @en', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('English · USD · US')).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await pickTemplate(page, 'Candles, soap & decor', 'Melt & pour soap');
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.getByRole('button', { name: 'Show my result' }).click();
  await expect(page.getByText('The price is not final yet')).toBeVisible();
  await expect(page.getByTestId('unit-cost')).toBeVisible();
  // Paywall never appears before the first result (TZ §8) — there is no paywall at all yet.
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('restarting onboarding does not pile up draft products', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Почати' }).click();
  await pickTemplate(page, 'Випічка', 'Печиво');
  await expect(page.getByText('1 з 7')).toBeVisible();
  await page.goto('/#/start');
  await pickTemplate(page, 'Свічки, мило, декор', 'Мило з основи');
  await expect(page.getByText(/з 6/)).toBeVisible();
  const count = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const req = indexedDB.open('assayla');
        req.onsuccess = () => {
          const tx = req.result.transaction('recipes', 'readonly');
          const c = tx.objectStore('recipes').count();
          c.onsuccess = () => resolve(c.result);
        };
      }),
  );
  expect(count).toBe(1);
});

test('grouped templates; quick prices accept an extra ingredient at the end', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Почати' }).click();
  // 12 folded sections; each opens into picture tiles.
  const sections = [
    'Святкове й сезонне',
    'Торти й десерти',
    'Порційні й мусові десерти',
    'Випічка',
    'Заморожені напівфабрикати',
    'Гарячі страви',
    'Фуршет і кейтеринг',
    'Салати й закуски',
    'Заготовки й консервація',
    'Здорове харчування',
    'Подарункові набори',
    'Свічки, мило, декор',
  ];
  for (const name of sections) {
    await expect(page.getByRole('button', { name: new RegExp(`^${name}`) })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  }
  await expect(page.getByRole('button', { name: 'Медовик', exact: true })).toHaveCount(0);
  for (const [section, names] of [
    ['Торти й десерти', ['Медовик', 'Бенто-торт', 'Тірамісу', 'Наполеон']],
    ['Заморожені напівфабрикати', ['Пельмені', 'Вареники з сиром', 'Голубці']],
    ['Фуршет і кейтеринг', ['Канапе (сет 20 шт)', 'Міні-бургери']],
  ] as const) {
    await page.getByRole('button', { name: new RegExp(`^${section}`) }).click();
    for (const name of names) {
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    }
  }
  // Quick search, across all sections.
  await page.getByRole('searchbox', { name: 'Знайти виріб' }).fill('борщ');
  await expect(page.getByRole('button', { name: 'Борщ', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Очистити пошук' }).click();
  await pickTemplate(page, 'Випічка', 'Домашній хліб');
  await expect(page.getByText('1 з 6')).toBeVisible();

  await page.getByRole('button', { name: 'Додати складник' }).click();
  const sheet = page.getByRole('dialog', { name: 'Додати складник' });
  await sheet.getByLabel('Складник і кількість').fill('50 г кунжуту');
  await sheet.getByRole('button', { name: 'Додати', exact: true }).click();
  // The sheet stays open for more lines; the field is cleared after adding.
  await expect(sheet.getByLabel('Складник і кількість')).toHaveValue('');
  await sheet.getByRole('button', { name: 'Готово' }).click();
  await expect(sheet).toBeHidden();

  // The current step stays; the new ingredient (no price yet) is asked last.
  await expect(page.getByText('1 з 7')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Борошно пшеничне — скільки коштує?' }),
  ).toBeVisible();
  for (let i = 1; i < 7; i++) {
    await expect(page.getByText(`${i} з 7`)).toBeVisible();
    await page.getByRole('button', { name: 'Пропустити', exact: true }).click();
  }
  await expect(page.getByText('7 з 7')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Кунжут — скільки коштує?' })).toBeVisible();
});
