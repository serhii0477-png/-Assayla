import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * Store screenshots with demo data (no brands), driven through the real UI in every language.
 * Labels come from the app's own translation files, so one script serves all six languages.
 * Scenes (TZ §12): 01 result · 02 quick prices · 03 price change impact · 04 customer card ·
 * 05 real hourly pay · 06 Pro · 07 home (bonus).
 */

const ROOT = join(import.meta.dirname, '..', '..');
const json = (file: string): unknown => JSON.parse(readFileSync(join(ROOT, file), 'utf8'));

type Dict = { [key: string]: string | Dict };
function translator(lang: string) {
  const dict = json(`src/i18n/${lang}.json`) as Dict;
  return (key: string, vars: Record<string, string> = {}): string => {
    let node: string | Dict | undefined = dict;
    for (const part of key.split('.')) node = typeof node === 'object' ? node[part] : undefined;
    if (typeof node !== 'string') throw new Error(`missing i18n key ${key}`);
    return node.replace(/\{\{(\w+)\}\}/g, (_, v: string) => vars[v] ?? '');
  };
}

const LIBRARY = json('src/data/seed/ingredients.json') as {
  seedKey: string;
  names: Record<string, string>;
}[];
const TEMPLATES = json('src/data/seed/templates.json') as {
  key: string;
  names: Record<string, string>;
}[];

/** Demo pack prices in USD (library pack sizes); converted to the device currency. */
const PRICE_USD: Record<string, number> = {
  flour_all_purpose: 1.2,
  sugar: 1.1,
  butter: 2.5,
  egg: 3,
  cocoa: 2.2,
  heavy_cream: 3,
  baking_powder: 0.3,
  cake_box: 12,
  honey: 5,
  sour_cream: 1.8,
  condensed_milk: 2.2,
  soy_wax: 9,
  fragrance_oil: 8,
  wick_cotton: 6,
  wick_sticker: 3,
  candle_dye: 4,
  candle_jar: 18,
  sticker_label: 4,
};
const FX: Record<string, { rate: number; dp: number }> = {
  en: { rate: 1, dp: 2 },
  ru: { rate: 1, dp: 2 }, // locale "ru" without a region → USD
  uk: { rate: 41, dp: 0 },
  pl: { rate: 4, dp: 2 },
  de: { rate: 0.95, dp: 2 },
  es: { rate: 0.95, dp: 2 },
};
const NAME: Record<string, string> = {
  en: 'Anna',
  uk: 'Оксано',
  ru: 'Анна',
  pl: 'Anno',
  de: 'Anna',
  es: 'Ana',
};

test('store screenshots', async ({ page }, info) => {
  const lang = String(info.project.metadata.lang);
  const t = translator(lang);
  const fx = FX[lang] ?? { rate: 1, dp: 2 };
  const money = (usd: number) => (Math.round(usd * fx.rate * 10 ** fx.dp) / 10 ** fx.dp).toString();
  const template = (key: string) => TEMPLATES.find((x) => x.key === key)?.names[lang] ?? key;
  const dir = join(ROOT, 'builds', 'store-screenshots', lang);
  const shot = async (name: string) => {
    await page.waitForTimeout(700); // number animations settle
    await page.screenshot({ path: join(dir, `${name}.png`) });
  };

  const question = new RegExp(
    `^${t('onboarding.prices.question', { name: '@@' })
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace('@@', '(.+)')}$`,
  );
  /** Answers every quick-price step from the demo price list; screenshots step `shotAt`. */
  async function quickPrices(shotAt?: number) {
    const title = page.getByRole('heading', { name: t('onboarding.prices.title') });
    const submit = page.getByRole('button', { name: t('onboarding.time.submit') });
    // Either the price steps or "Your time" (all prices already known) comes first.
    await expect(title.or(submit)).toBeVisible();
    if (await submit.isVisible()) return;
    const progress = page.locator('header p').first();
    const total = Number(/(\d+)\D*$/.exec((await progress.textContent()) ?? '')?.[1] ?? 0);
    for (let step = 1; step <= total; step++) {
      await expect(progress).toHaveText(new RegExp(`^${step}\\D+${total}$`));
      const ask = await page.locator('h2').first().textContent();
      const name = question.exec(ask?.trim() ?? '')?.[1] ?? '';
      const key = LIBRARY.find((i) => i.names[lang] === name)?.seedKey ?? '';
      await page.getByLabel(t('pantry.pack.price')).fill(money(PRICE_USD[key] ?? 2));
      if (step === shotAt) await shot('02-quick-prices');
      await page.getByRole('button', { name: t('common.next') }).click();
    }
    await expect(submit).toBeVisible();
  }

  async function finishTime(first: boolean) {
    await expect(page.getByRole('button', { name: t('onboarding.time.submit') })).toBeVisible();
    if (first) await page.getByLabel(t('onboarding.time.rate')).fill(money(15));
    await page.getByRole('button', { name: t('onboarding.time.submit') }).click();
    await expect(page.getByTestId('recommended-price')).toBeVisible();
  }

  const currentPrice = page.getByLabel(t('result.currentPrice'));
  const save = page.getByRole('button', { name: t('result.save') });

  // Welcome with a name for the greeting.
  await page.goto('/');
  await page.getByLabel(t('onboarding.welcome.nameLabel')).fill(NAME[lang] ?? 'Anna');
  await page.getByRole('button', { name: t('onboarding.welcome.start') }).click();

  // "What do you make?": find the product by name (sections start folded).
  const pick = async (key: string) => {
    await page
      .getByRole('searchbox', { name: t('onboarding.pick.search.label') })
      .fill(template(key));
    await page.getByRole('button', { name: template(key), exact: true }).click();
  };

  // Product 1: chocolate cake — quick prices (02), result (01), real hourly pay (05).
  await pick('cake');
  await quickPrices(3);
  await finishTime(true);
  await shot('01-result');
  await currentPrice.fill(money(40));
  await expect(page.getByTestId('verdict')).toBeVisible();
  await page.getByTestId('verdict').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 120);
  await shot('05-hourly-pay');
  await currentPrice.fill(money(65));
  await save.click();

  // Products 2 and 3; the third save opens the one-time Pro offer (06).
  for (const [key, price] of [
    ['honey_cake', 95],
    ['soy_candle', 15],
  ] as const) {
    await page.getByRole('button', { name: t('home.newProduct') }).click();
    await pick(key);
    await quickPrices();
    await finishTime(false);
    await currentPrice.fill(money(price));
    await save.click();
  }
  const paywall = page.getByRole('dialog', { name: t('paywall.title') });
  await expect(paywall).toBeVisible();
  // The test build uses demo billing: hide its note and DEMO prices; real prices come from Play.
  const hideDemo = await page.addStyleTag({
    content:
      '[data-testid="paywall-demo"], [data-testid="paywall-plans"] { display: none !important; }',
  });
  await shot('06-pro');
  await hideDemo.evaluate((el) => (el as HTMLElement).remove());
  await page.keyboard.press('Escape');
  await expect(paywall).toBeHidden();

  // Home with the greeting and pastel cards (07).
  await page.getByRole('button', { name: t('common.gotIt') }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('07-home');

  // Flour gets 50% pricier → impact on two products (03).
  await page.getByRole('link', { name: t('nav.ingredients'), exact: true }).click();
  const flour = LIBRARY.find((i) => i.seedKey === 'flour_all_purpose')?.names[lang] ?? '';
  await page
    .getByRole('button', { name: new RegExp(flour) })
    .first()
    .click();
  await page.getByLabel(t('pantry.pack.price')).fill(money(1.8));
  await page.getByLabel(t('pantry.pack.price')).press('Enter');
  await expect(page.getByRole('dialog', { name: t('impact.title') })).toBeVisible();
  await shot('03-price-impact');
  await page.keyboard.press('Escape');

  // Customer card (04).
  await page.getByRole('link', { name: t('nav.products'), exact: true }).click();
  await page.getByRole('link', { name: new RegExp(template('cake')) }).click();
  await page.getByRole('button', { name: t('card.open') }).click();
  await expect(page.getByTestId('card')).toBeVisible();
  await shot('04-customer-card');
});
