import { defineConfig } from '@playwright/test';

/**
 * Google Play screenshots (TZ §12): `npm run store:screenshots` → builds/store-screenshots/<lang>/.
 * Phone portrait 1080×1920 (360×640 CSS px at 3×): within Play's 2:1 aspect-ratio limit.
 * Each language is its own project, so the device locale (and default currency) matches.
 */
const LANGS = [
  ['en', 'en-US'],
  ['uk', 'uk-UA'],
  ['ru', 'ru'],
  ['pl', 'pl-PL'],
  ['de', 'de-DE'],
  ['es', 'es-ES'],
] as const;

export default defineConfig({
  testDir: './tests/store',
  fullyParallel: true,
  workers: 3,
  timeout: 120_000,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'light',
  },
  projects: LANGS.map(([lang, locale]) => ({
    name: lang,
    use: { locale },
    metadata: { lang },
  })),
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
