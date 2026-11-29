// Checks docs/STORE_LISTING.md against Google Play limits (TZ §12):
// title ≤ 30, short description ≤ 80, full description ≤ 4000 characters, per language.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'STORE_LISTING.md');
const text = readFileSync(file, 'utf8');
const LIMITS = { Title: 30, 'Short description': 80, 'Full description': 4000 };
const errors = [];
const rows = [];

for (const section of text.split(/^## /m).slice(1)) {
  const lang = section.split('\n')[0].trim();
  if (!/^[a-z]{2}(-[A-Z]{2})? — /.test(lang)) continue; // only language sections
  const lengths = {};
  for (const [field, max] of Object.entries(LIMITS)) {
    const m = section.match(new RegExp(`### ${field}\\s+\`\`\`text\\n([\\s\\S]*?)\\n\`\`\``));
    if (!m) {
      errors.push(`${lang}: missing "${field}"`);
      continue;
    }
    const len = [...m[1].trim()].length; // characters, not UTF-16 units
    lengths[field] = len;
    if (len > max) errors.push(`${lang}: ${field} is ${len} > ${max}`);
  }
  rows.push(
    `${lang.padEnd(22)} title ${lengths.Title} · short ${lengths['Short description']} · full ${lengths['Full description']}`,
  );
}

console.log(rows.join('\n'));
if (rows.length === 0) errors.push('no language sections found');
if (errors.length) {
  console.error(`store listing check failed:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log('store listing check passed');
