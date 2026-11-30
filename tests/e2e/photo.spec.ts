import { expect, test } from '@playwright/test';

/** 1.0.2: the customer-card photo can be moved, zoomed or shown whole. */

test('card photo: whole photo, drag to move, zoom, export', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Почати' }).click();
  await page.getByRole('button', { name: 'Печиво', exact: true }).click();
  for (let step = 1; step <= 7; step++) {
    await expect(page.getByText(`${step} з 7`)).toBeVisible();
    await page.getByRole('button', { name: 'Пропустити', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Показати результат' }).click();
  await page.getByRole('button', { name: 'Зберегти виріб' }).click();
  await page.getByRole('link', { name: /Печиво/ }).click();
  await page.getByRole('button', { name: 'Поділитися карткою' }).click();

  // A real 600×800 portrait photo drawn in the browser (like a phone picture of a cake).
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 600;
    c.height = 800;
    const g = c.getContext('2d');
    if (!g) return '';
    g.fillStyle = '#5b3a29';
    g.fillRect(0, 0, 600, 800);
    g.fillStyle = '#c98b5c';
    g.fillRect(100, 250, 400, 300);
    return c.toDataURL('image/jpeg', 0.9);
  });
  await page.getByLabel('Додати фото').setInputFiles({
    name: 'cake.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(dataUrl.split(',')[1] ?? '', 'base64'),
  });
  const photo = page.getByTestId('card-photo');
  await expect(photo).toBeVisible();
  await expect(page.getByText('Фото на картці', { exact: true })).toBeVisible();

  // Whole photo: nothing cut off (blurred background + the full photo).
  await page.getByText('Ціле фото', { exact: true }).click();
  await expect(photo.locator('img')).toHaveCount(2);

  // Fill the frame, then drag the photo with a finger (mouse here) and zoom.
  await page.getByText('Заповнити рамку', { exact: true }).click();
  await expect(photo.locator('img')).toHaveCount(1);
  await photo.scrollIntoViewIfNeeded();
  const box = await photo.boundingBox();

  if (!box) throw new Error('no photo box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 30, { steps: 5 });
  await page.mouse.up();
  await expect(photo.locator('img')).not.toHaveCSS('object-position', '50% 50%');
  await page.getByLabel('Збільшення').fill('200');
  await expect(photo.locator('img')).toHaveAttribute('style', /scale\(2\)/);

  // The placement is saved and used in the exported picture.
  await page.reload();
  await expect(page.getByTestId('card-photo').locator('img')).not.toHaveCSS(
    'object-position',
    '50% 50%',
  );
  const [png] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Поділитися картинкою' }).click(),
  ]);
  expect(png.suggestedFilename()).toMatch(/\.png$/);
});
