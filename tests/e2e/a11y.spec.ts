import AxeBuilder from '@axe-core/playwright';
import { pickTemplate } from './pick';
import { expect, test, type Page } from '@playwright/test';

/**
 * TZ §10 accessibility: WCAG 2.1 AA (contrast, names for TalkBack, roles) on every main screen,
 * in light and dark themes, and no horizontal scrolling at 200% font size.
 */

async function audit(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const summary = violations.map(
    (v) =>
      `${screen}: ${v.id} (${v.impact}) — ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(summary, summary.join('\n')).toEqual([]);
}

async function noHorizontalScroll(page: Page, screen: string) {
  const { overflow, culprits } = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const culprits = [...document.querySelectorAll('body *')]
      .filter((el) => el.getBoundingClientRect().right > w + 1)
      .slice(-3)
      .map((el) => `<${el.tagName.toLowerCase()}> "${(el.textContent ?? '').trim().slice(0, 40)}"`);
    return { overflow: document.documentElement.scrollWidth - w, culprits };
  });
  expect(
    overflow,
    `${screen}: page is ${overflow}px wider than the screen: ${culprits.join(', ')}`,
  ).toBeLessThanOrEqual(1);
}

/** TZ §10: touch targets ≥ 48 dp (visible buttons, links, fields, radio/checkbox labels). */
async function touchTargets(page: Page, screen: string) {
  const small = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        'button, a[href], input:not([type=radio]):not([type=checkbox]):not([type=file]), select, textarea, label:has(input[type=radio]), label:has(input[type=checkbox])',
      ),
    ]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const hidden = r.width === 0 || getComputedStyle(el).visibility === 'hidden';
        return (
          !hidden && !el.closest('[aria-hidden="true"]') && (r.height < 47.5 || r.width < 47.5)
        );
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        const name = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? '';
        return `<${el.tagName.toLowerCase()}> "${name}" ${Math.round(r.width)}×${Math.round(r.height)}`;
      }),
  );
  expect(small, `${screen}: small touch targets:\n${small.join('\n')}`).toEqual([]);
}

/** Welcome → cookies → skip prices → time → result → save; checks run at each screen. */
async function walk(page: Page, check: (screen: string) => Promise<void>) {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Почати' })).toBeVisible();
  await check('welcome');
  await page.getByRole('button', { name: 'Почати' }).click();
  await expect(page.getByRole('heading', { name: 'Над чим працюємо?' })).toBeVisible();
  await check('what do you make');
  await page.getByRole('button', { name: /^Святкове й сезонне/ }).click();
  await expect(page.getByRole('button', { name: 'Паска', exact: true })).toBeVisible();
  await check('what do you make: open section');
  await page.getByRole('button', { name: 'Свій виріб' }).click();
  await expect(page.getByRole('dialog', { name: 'Свій виріб' })).toBeVisible();
  await check('own tile sheet');
  await page.getByRole('dialog').getByRole('button', { name: 'Закрити' }).first().click();
  await pickTemplate(page, 'Випічка', 'Печиво');
  await expect(page.getByText('1 з 7')).toBeVisible();
  await check('quick prices');
  await page.getByLabel('Ціна', { exact: true }).fill('48');
  await page.getByRole('button', { name: 'Далі' }).click();
  for (let step = 2; step <= 7; step++) {
    await expect(page.getByText(`${step} з 7`)).toBeVisible();
    await page.getByRole('button', { name: 'Пропустити', exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'Ваш час' })).toBeVisible();
  await check('your time');
  await page.getByLabel('Бажана оплата за годину').fill('150');
  await page.getByRole('button', { name: 'Показати результат' }).click();
  await expect(page.getByTestId('recommended-price')).toBeVisible();
  await page.getByLabel('Ваша поточна ціна').fill('20');
  await expect(page.getByTestId('verdict')).toBeVisible();
  await check('result');
  await page.getByRole('button', { name: 'Зберегти виріб' }).click();
  await expect(page.getByRole('heading', { name: 'Привіт!' })).toBeVisible();
  await check('home');
  await page.getByRole('button', { name: 'Список' }).click();
  await expect(page.getByTestId('home-products')).toHaveAttribute('data-view', 'list');
  await check('home: list');
  await page.getByRole('button', { name: 'Таблиця' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await check('home: table');
  await page.getByRole('button', { name: 'Плитки' }).click();
  await page.getByRole('link', { name: /Печиво/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Печиво' })).toBeVisible();
  await check('product editor');
  const suggest = page.getByRole('button', { name: 'Підказати складники' });
  // "Ingredients" is open by default in the editor.
  if (!(await suggest.isVisible())) await page.locator('#section-lines summary').click();
  await suggest.dispatchEvent('click'); // at 200% font the sticky bars may cover it
  await expect(page.getByRole('dialog', { name: 'Що ще додати?' })).toBeVisible();
  await check('suggest ingredients');
  await page.getByRole('dialog').getByRole('button', { name: 'Закрити' }).first().click();
  await page.goto('/#/ingredients'); // the editor has no tab bar
  await expect(page.getByRole('heading', { level: 1, name: 'Інгредієнти' })).toBeVisible();
  await check('ingredients');
  await page.getByRole('link', { name: 'Налаштування', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Налаштування' })).toBeVisible();
  await check('settings');
}

test('WCAG 2.1 AA on all main screens — light theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await walk(page, (screen) => audit(page, `light/${screen}`));
});

test('touch targets are at least 48 dp on all main screens', async ({ page }) => {
  await walk(page, (screen) => touchTargets(page, screen));
});

test('WCAG 2.1 AA on all main screens — dark theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await walk(page, (screen) => audit(page, `dark/${screen}`));
});

test('200% font size: no horizontal scrolling', async ({ page }) => {
  // Android's font scale enlarges the root font size; every size in the app is in rem.
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '200%';
    });
  });
  await walk(page, (screen) => noHorizontalScroll(page, screen));
});
