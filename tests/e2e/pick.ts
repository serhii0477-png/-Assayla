import type { Page } from '@playwright/test';

/** "What do you make?": open the folded section, then tap the product tile. */
export async function pickTemplate(page: Page, section: string, tile: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${section}`) }).click();
  await page.getByRole('button', { name: tile, exact: true }).click();
}
