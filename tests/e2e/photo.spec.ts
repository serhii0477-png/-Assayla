import { expect, test } from '@playwright/test';
import { pickTemplate } from './pick';

/** The customer-card photo: whole or filling the frame, moved any way, pinch/slider zoom. */

test('card photo: whole photo, move in any direction, pinch zoom, export', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Почати' }).click();
  await pickTemplate(page, 'Випічка', 'Печиво');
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

  const img = page.getByTestId('card-photo-img');
  /** The photo's shift (in % of the frame) and zoom, read from its transform. */
  const placement = async () => {
    const style = (await img.getAttribute('style')) ?? '';
    const m = /translate\((-?[\d.]+)%, (-?[\d.]+)%\) scale\(([\d.]+)\)/.exec(style);
    if (!m) throw new Error(`no transform in ${style}`);
    return { dx: Number(m[1]), dy: Number(m[2]), zoom: Number(m[3]) };
  };

  // A new photo is added whole: nothing cut off. Its plain brown backdrop fills the rest of the
  // frame (no blurred copy needed).
  await expect(img).toHaveCSS('object-fit', 'contain');
  await expect(page.getByRole('radio', { name: 'Ціле фото' })).toBeChecked();
  await expect(photo).toHaveCSS(
    'background-color',
    /^rgb\((8[6-9]|9[0-6]), (5[3-9]|6[0-3]), (3[6-9]|4[0-6])\)$/,
  );
  await expect(photo.locator('img')).toHaveCount(1);

  // Fill the frame, then move the photo sideways and down with one finger (mouse here).
  await page.getByText('Заповнити рамку', { exact: true }).click();
  await expect(img).toHaveCSS('object-fit', 'cover');
  await photo.scrollIntoViewIfNeeded();
  const box = await photo.boundingBox();
  if (!box) throw new Error('no photo box');
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 40, cy + 30, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await placement()).dx).toBeGreaterThan(5);
  expect((await placement()).dy).toBeGreaterThan(5);

  // Two fingers spreading apart zoom in.
  await photo.evaluate(
    (el, at) => {
      const fire = (type: string, pointerId: number, x: number) =>
        el.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerId,
            pointerType: 'touch',
            isPrimary: pointerId === 1,
            clientX: x,
            clientY: at.y,
          }),
        );
      fire('pointerdown', 1, at.x - 20);
      fire('pointerdown', 2, at.x + 20);
      for (let i = 1; i <= 5; i++) {
        fire('pointermove', 1, at.x - 20 - i * 4);
        fire('pointermove', 2, at.x + 20 + i * 4);
      }
      fire('pointerup', 1, at.x - 40);
      fire('pointerup', 2, at.x + 40);
    },
    { x: cx, y: cy },
  );
  await expect.poll(async () => (await placement()).zoom).toBeGreaterThan(1.8);
  await expect(page.getByLabel('Збільшення')).not.toHaveValue('100');

  // The slider sets the zoom too.
  await page.getByLabel('Збільшення').fill('250');
  await expect.poll(async () => (await placement()).zoom).toBe(2.5);

  // The placement is saved and used in the exported picture.
  await page.reload();
  await expect.poll(async () => (await placement()).dx).toBeGreaterThan(5);
  const [png] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Поділитися картинкою' }).click(),
  ]);
  expect(png.suggestedFilename()).toMatch(/\.png$/);
});
