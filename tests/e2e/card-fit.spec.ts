import { expect, test, type Page } from '@playwright/test';
import { pickTemplate } from './pick';

/**
 * 1.0.5: with a photo and everything switched on, the price used to be pushed past the bottom of
 * the card (cut off) and sat on the left; in "bold" the round photo covered the product name.
 * The price must always be whole, inside the card and centred; the photo never covers the name.
 */

async function productCard(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Почати' }).click();
  await pickTemplate(page, 'Торти й десерти', 'Шоколадний торт');
  // Skip all prices; the card still gets the recommended price.
  const timeHeading = page.getByRole('heading', { name: 'Ваш час' });
  for (let i = 0; i < 10 && !(await timeHeading.isVisible()); i++) {
    await page.getByRole('button', { name: 'Пропустити', exact: true }).click();
    await page.waitForTimeout(100);
  }
  await page.getByRole('button', { name: 'Показати результат' }).click();
  await page.getByLabel('Ваша поточна ціна').fill('655,14');
  await page.getByRole('button', { name: 'Зберегти виріб' }).click();
  await page.getByRole('link', { name: /Шоколадний торт/ }).click();
  await page.getByRole('button', { name: 'Поділитися карткою' }).click();
}

async function addPhoto(page: Page) {
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 860;
    const g = c.getContext('2d');
    if (!g) return '';
    g.fillStyle = '#f7f7f7';
    g.fillRect(0, 0, 900, 860);
    g.fillStyle = '#5b3a29';
    g.fillRect(200, 200, 500, 450);
    return c.toDataURL('image/jpeg', 0.9);
  });
  await page.getByLabel('Додати фото').setInputFiles({
    name: 'cake.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(dataUrl.split(',')[1] ?? '', 'base64'),
  });
  await expect(page.getByTestId('card-photo')).toBeVisible();
}

/** Price box vs card box, in the card's own (unscaled) pixels. */
async function priceFit(page: Page) {
  return page.getByTestId('card').evaluate((card) => {
    const price = card.querySelector('[data-testid="card-price"]');
    if (!price) throw new Error('no price on the card');
    const c = card.getBoundingClientRect();
    const p = price.getBoundingClientRect();
    const scale = c.width / (card as HTMLElement).offsetWidth;
    return {
      bottomGap: (c.bottom - p.bottom) / scale,
      topInside: p.top >= c.top,
      leftGap: (p.left - c.left) / scale,
      rightGap: (c.right - p.right) / scale,
      textFits: price.scrollWidth <= price.clientWidth + 1,
      photoOverName: (() => {
        const photo = card.querySelector('[data-testid="card-photo"]')?.getBoundingClientRect();
        const name = card.querySelector('h1')?.getBoundingClientRect();
        if (!photo || !name) return false;
        return (
          photo.left < name.right &&
          name.left < photo.right &&
          photo.top < name.bottom &&
          name.top < photo.bottom
        );
      })(),
    };
  });
}

test('price is whole, inside the card and centred — long content, every style', async ({
  page,
}) => {
  await productCard(page);
  await addPhoto(page);

  await page.getByText('Склад', { exact: true }).click();
  await page.getByText('Вагу чи розмір', { exact: true }).click();
  await page.getByLabel(/^Вага чи розмір, наприклад/).fill('1,2 кг');
  await page
    .getByLabel('Короткий опис (необов’язково)')
    .fill('Ніжний шоколадний бісквіт із вершковим кремом, карамеллю та свіжими ягодами.');
  await page.getByText('Ваш бренд', { exact: true }).click();
  await page.getByLabel('Назва бренду чи ваше ім’я').fill('Солодка майстерня Олени');
  await page
    .getByLabel('Контакт (телефон, @акаунт, сайт)')
    .fill('@sweet.olena · +380 67 000 00 00');
  await page.getByLabel('Контакт (телефон, @акаунт, сайт)').blur();

  for (const style of ['Класичний', 'Мінімалізм', 'Яскравий']) {
    await page.getByText(style, { exact: true }).click();
    await expect(page.getByTestId('card')).toContainText('Солодка майстерня Олени');
    const fit = await priceFit(page);
    expect(fit.topInside, style).toBe(true);
    expect(fit.bottomGap, `${style}: space under the price`).toBeGreaterThanOrEqual(12);
    expect(Math.abs(fit.leftGap - fit.rightGap), `${style}: centred`).toBeLessThanOrEqual(1);
    expect(fit.textFits, `${style}: price text not cut`).toBe(true);
    expect(fit.photoOverName, `${style}: photo covers the name`).toBe(false);
  }
});
