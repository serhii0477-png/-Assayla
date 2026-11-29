// Renders the legacy launcher PNGs (Android 7–7.1; API 26+ uses the adaptive vector icon)
// from the brand mark with headless Chromium (Playwright is already a dev dependency).
// usage: node scripts/android/icons.mjs
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const res = join(root, 'android', 'app', 'src', 'main', 'res');
const SIZES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

// The mark comes from public/icon.svg (same geometry as res/drawable/ic_launcher_mark.xml).
const iconSvg = readFileSync(join(root, 'public', 'icon.svg'), 'utf8');
const mark = iconSvg.slice(iconSvg.indexOf('<g '), iconSvg.lastIndexOf('</svg>'));
const BG = '#FCEFE7';

const svg = (shape) => `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="100%" height="100%">
    ${shape === 'round' ? `<circle cx="54" cy="54" r="54" fill="${BG}"/>` : `<rect x="4" y="4" width="100" height="100" rx="22" fill="${BG}"/>`}
    ${mark}
  </svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [density, size] of Object.entries(SIZES)) {
  const dir = join(res, `mipmap-${density}`);
  mkdirSync(dir, { recursive: true });
  rmSync(join(dir, 'ic_launcher_foreground.png'), { force: true }); // replaced by the vector
  for (const [file, shape] of [
    ['ic_launcher.png', 'square'],
    ['ic_launcher_round.png', 'round'],
  ]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg(shape)}</body></html>`,
    );
    await page.screenshot({ path: join(dir, file), omitBackground: true });
  }
  console.log(`mipmap-${density}: ${size}px`);
}
await browser.close();
