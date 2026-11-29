// Renders the legacy launcher PNGs (Android 7–7.1; API 26+ uses the adaptive vector icon)
// from the brand mark with headless Chromium (Playwright is already a dev dependency).
// usage: node scripts/android/icons.mjs
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const res = join(root, 'android', 'app', 'src', 'main', 'res');
const SIZES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

// Same geometry as res/drawable/ic_launcher_mark.xml (108-unit canvas).
const mark = `
  <circle cx="54" cy="54" r="27" fill="none" stroke="#fff" stroke-width="3.5"/>
  <path d="M37 48H71M54 40V69M45 69H63" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none"/>
  <path d="M37 48L31 59H43ZM71 48L65 59H77Z" fill="#fff"/>`;

const svg = (shape) => `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="100%" height="100%">
    ${shape === 'round' ? '<circle cx="54" cy="54" r="54" fill="#7B3F8F"/>' : '<rect x="4" y="4" width="100" height="100" rx="22" fill="#7B3F8F"/>'}
    <g transform="translate(54 54) scale(1.25) translate(-54 -54)">${mark}</g>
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
