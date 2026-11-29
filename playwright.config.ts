import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs against the production build (`vite preview`), so the CSP and lazy chunks are tested too.
 * Mobile viewport: the app is phone-first.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'], locale: 'uk-UA', timezoneId: 'Europe/Kyiv' },
      grepInvert: /@en/,
    },
    {
      name: 'mobile-chromium-en',
      use: { ...devices['Pixel 7'], locale: 'en-US' },
      grep: /@en/,
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
