// TZ §10: AAB ≤ 20 MB. Run after `bundleRelease`.
import { statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT_MB = 20;
const aab = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'android/app/build/outputs/bundle/release/app-release.aab',
);
const mb = statSync(aab).size / 1024 / 1024;
console.log(`app-release.aab: ${mb.toFixed(2)} MB (limit ${LIMIT_MB} MB)`);
if (mb > LIMIT_MB) process.exit(1);
