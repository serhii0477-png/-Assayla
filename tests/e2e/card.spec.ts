import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { pickTemplate } from './pick';

/**
 * TZ M6: the customer card exports as PNG and PDF in ≤ 3 taps from the product, long names are
 * not cut, en and uk both render. The test browser has no share sheet, so the file downloads.
 */

test.beforeEach(async ({ page }) => {
  // Force the download path even on desktop browsers that support Web Share.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
});

async function quickProduct(
  page: Page,
  t: {
    start: string;
    section: string;
    pick: string;
    skip: string;
    time: string;
    show: string;
    save: string;
  },
) {
  await page.goto('/');
  await page.getByRole('button', { name: t.start }).click();
  await pickTemplate(page, t.section, t.pick);
  // Skip all prices; the card can still be made (with the recommended price).
  const timeHeading = page.getByRole('heading', { name: t.time });
  for (let i = 0; i < 10 && !(await timeHeading.isVisible()); i++) {
    await page.getByRole('button', { name: t.skip, exact: true }).click();
    await page.waitForTimeout(100);
  }
  await page.getByRole('button', { name: t.show }).click();
  await page.getByRole('button', { name: t.save }).click();
}

function pngSize(file: string): { width: number; height: number } {
  const b = readFileSync(file);
  expect(Array.from(b.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

test('uk: share a card as PNG and PDF; long name is not cut', async ({ page }) => {
  await quickProduct(page, {
    start: 'Почати',
    section: 'Торти й десерти',
    pick: 'Шоколадний торт',
    skip: 'Пропустити',
    time: 'Ваш час',
    show: 'Показати результат',
    save: 'Зберегти виріб',
  });

  // Long name.
  await page.getByRole('link', { name: /Шоколадний торт/ }).click();
  await page.getByText('Праця й час', { exact: true }).click();
  const longName = 'Шоколадний торт «Прага» з вишнею та вершковим кремом на замовлення';
  await page.getByLabel('Назва виробу').fill(longName);
  await page.getByLabel('Назва виробу').press('Enter');

  // Tap 1: open the card.
  await page.getByRole('button', { name: 'Поділитися карткою' }).click();
  const card = page.getByTestId('card');
  await expect(card.getByRole('heading', { level: 1 })).toHaveText(longName);
  const box = await card.getByRole('heading', { level: 1 }).boundingBox();
  const cardBox = await card.boundingBox();
  expect(box && cardBox && box.x + box.width <= cardBox.x + cardBox.width + 1).toBe(true);
  await expect(page.getByTestId('card-watermark')).toHaveText('зроблено в Assayla');

  // Tap 2: share → file.
  const [png] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Поділитися картинкою' }).click(),
  ]);
  expect(png.suggestedFilename()).toMatch(/\.png$/);
  expect(pngSize(await png.path())).toEqual({ width: 1080, height: 1350 });

  // PDF is Pro (TZ §8): paywall first, then a demo purchase unlocks it.
  await page.getByRole('button', { name: 'PDF' }).click();
  const paywall = page.getByRole('dialog', { name: 'Знайте свою ціну по всіх виробах' });
  await expect(paywall.getByText('Картки в PDF — у Pro')).toBeVisible();
  await paywall.getByRole('button', { name: 'Спробувати безкоштовно' }).click();
  await expect(page.getByTestId('card-watermark')).toHaveCount(0);

  const [pdf] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'PDF' }).click(),
  ]);
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
  const pdfBytes = readFileSync(await pdf.path());
  expect(pdfBytes.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
  expect(pdfBytes.toString('latin1')).toContain('/Width 1080 /Height 1350');
});

test('en: card renders and exports @en', async ({ page }) => {
  await quickProduct(page, {
    start: 'Start',
    section: 'Baking',
    pick: 'Cookies',
    skip: 'Skip',
    time: 'Your time',
    show: 'Show my result',
    save: 'Save product',
  });
  await page.getByRole('link', { name: /Cookies/ }).click();
  await page.getByRole('button', { name: 'Share card' }).click();
  await page.getByText('Minimal', { exact: true }).click();
  await expect(page.getByTestId('card').getByRole('heading', { level: 1 })).toHaveText('Cookies');
  // No prices entered: a zero price is never put on a customer card.
  await expect(page.getByTestId('card-price')).toHaveCount(0);
  const [png] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Share picture' }).click(),
  ]);
  expect(pngSize(await png.path())).toEqual({ width: 1080, height: 1350 });
});
