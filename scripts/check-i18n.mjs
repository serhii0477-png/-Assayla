// Verifies that every locale has the same keys as English (TZ §9).
// Plural forms are compared by their base key; each locale must provide its own CLDR categories.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'i18n');
const BASE = 'en';
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

function flatten(obj, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object') flatten(value, path, out);
    else out.set(path, value);
  }
  return out;
}

function analyse(lng) {
  const flat = flatten(JSON.parse(readFileSync(join(dir, `${lng}.json`), 'utf8')));
  const keys = new Set();
  const plurals = new Map(); // base key -> Set of categories
  const empty = [];
  for (const [key, value] of flat) {
    if (typeof value !== 'string' || value.trim() === '') empty.push(key);
    const match = key.match(PLURAL_SUFFIX);
    if (match) {
      const base = key.slice(0, -match[0].length);
      keys.add(base);
      if (!plurals.has(base)) plurals.set(base, new Set());
      plurals.get(base).add(match[1]);
    } else {
      keys.add(key);
    }
  }
  return { keys, plurals, empty };
}

const locales = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5));

const base = analyse(BASE);
const errors = [];

for (const lng of locales) {
  const current = lng === BASE ? base : analyse(lng);
  for (const key of current.empty) errors.push(`[${lng}] empty value: ${key}`);
  if (lng === BASE) continue;

  for (const key of base.keys) if (!current.keys.has(key)) errors.push(`[${lng}] missing: ${key}`);
  for (const key of current.keys) if (!base.keys.has(key)) errors.push(`[${lng}] extra: ${key}`);

  const required = new Intl.PluralRules(lng).resolvedOptions().pluralCategories;
  for (const [key, categories] of current.plurals) {
    for (const cat of required) {
      if (!categories.has(cat)) errors.push(`[${lng}] plural ${key} lacks "${cat}"`);
    }
  }
}

// English must have its own plural categories too.
const enRequired = new Intl.PluralRules(BASE).resolvedOptions().pluralCategories;
for (const [key, categories] of base.plurals) {
  for (const cat of enRequired) {
    if (!categories.has(cat)) errors.push(`[${BASE}] plural ${key} lacks "${cat}"`);
  }
}

if (errors.length) {
  console.error(`i18n check failed (${errors.length}):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`i18n check passed: ${locales.join(', ')} · ${base.keys.size} keys`);
