// Builds src/data/seed/ingredients.json and docs/SEED_SOURCES.md from ingredients.def.mjs
// and the USDA FoodData Central SR Legacy CSV export (not stored in the repo).
//
// usage: node scripts/seed/build-seed.mjs <path-to-FoodData_Central_sr_legacy_food_csv_dir>
// Download: https://fdc.nal.usda.gov/download-datasets (SR Legacy, CSV, April 2018).
//
// density (g/ml) = gram_weight of the portion / its volume in ml (US customary measures, as USDA uses).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INGREDIENTS } from './ingredients.def.mjs';
import { NAMES } from './ingredients.i18n.mjs';

const EXTRA_LANGS = ['ru', 'pl', 'de', 'es'];

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const csvDir = process.argv[2];
if (!csvDir) {
  console.error('usage: node scripts/seed/build-seed.mjs <usda-sr-legacy-csv-dir>');
  process.exit(1);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...data] = rows;
  return data
    .filter((r) => r.length > 1)
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

const read = (name) => parseCsv(readFileSync(join(csvDir, name), 'utf8'));
const foods = new Map(read('food.csv').map((r) => [r.fdc_id, r.description]));
const units = new Map(read('measure_unit.csv').map((r) => [r.id, r.name]));
const portions = new Map();
for (const r of read('food_portion.csv')) {
  const unit = units.get(r.measure_unit_id) ?? '';
  const label = [r.amount, unit === 'undetermined' ? '' : unit, r.modifier, r.portion_description]
    .filter(Boolean)
    .join(' ');
  const list = portions.get(r.fdc_id) ?? [];
  list.push({ label, amount: Number(r.amount), grams: Number(r.gram_weight) });
  portions.set(r.fdc_id, list);
}

// US customary volumes in ml (USDA household measures).
const VOLUME_ML = {
  cup: 236.5882365,
  tbsp: 14.78676478125,
  tablespoon: 14.78676478125,
  tsp: 4.92892159375,
  teaspoon: 4.92892159375,
  'fl oz': 29.5735295625,
  liter: 1000,
};

function portionVolumeMl(p) {
  const inner = /\((\d+(?:\.\d+)?) (tbsp|tsp|cup)\)/.exec(p.label);
  if (inner) return Number(inner[1]) * VOLUME_ML[inner[2]];
  const m = /\b(cup|tbsp|tablespoon|tsp|teaspoon|fl oz|liter)\b/.exec(p.label);
  if (!m) throw new Error(`No volume unit in portion "${p.label}"`);
  return p.amount * VOLUME_ML[m[1]];
}

function findPortion(ref, key) {
  const list = portions.get(String(ref.fdc)) ?? [];
  const p = list.find((x) => x.label === ref.portion);
  if (!p) {
    throw new Error(
      `${key}: portion "${ref.portion}" not found for fdc ${ref.fdc}. Available: ${list.map((x) => x.label).join(' | ')}`,
    );
  }
  return p;
}

const round = (n, dp) => String(Number(n.toFixed(dp)));

const out = [];
const sourceRows = [];
const keys = new Set();
for (const def of INGREDIENTS) {
  if (keys.has(def.key)) throw new Error(`duplicate key ${def.key}`);
  keys.add(def.key);
  const item = {
    seedKey: def.key,
    category: def.cat,
    names: { en: def.en, uk: def.uk },
    synonyms: { en: def.syn.en, uk: def.syn.uk },
    pack: { qty: String(def.pack[0]), unit: def.pack[1] },
  };
  const tr = NAMES[def.key];
  if (!tr) throw new Error(`no ru/pl/de/es names for ${def.key}`);
  for (const lng of EXTRA_LANGS) {
    const [name, ...syn] = (tr[lng] ?? '').split('|').map((x) => x.trim());
    if (!name) throw new Error(`no ${lng} name for ${def.key}`);
    item.names[lng] = name;
    item.synonyms[lng] = syn;
  }
  const sources = [];
  if (def.density) {
    const p = findPortion(def.density, def.key);
    const density = p.grams / portionVolumeMl(p);
    item.densityGPerMl = round(density, 3);
    sources.push(
      `USDA FDC ${def.density.fdc} (${foods.get(String(def.density.fdc))}): ${p.label} = ${p.grams} g → ${item.densityGPerMl} g/ml`,
    );
  }
  if (def.piece) {
    const p = findPortion(def.piece, def.key);
    item.gramsPerPiece = round(p.grams / p.amount, 1);
    sources.push(
      `USDA FDC ${def.piece.fdc} (${foods.get(String(def.piece.fdc))}): ${p.label} = ${p.grams} g`,
    );
  }
  // Compact reference in the bundle (full text lives in docs/SEED_SOURCES.md).
  const fdcIds = [...new Set([def.density?.fdc, def.piece?.fdc].filter(Boolean))];
  if (fdcIds.length) item.usdaFdcIds = fdcIds;
  out.push(item);
  sourceRows.push(
    `| \`${def.key}\` | ${def.en} | ${item.densityGPerMl ?? '—'} | ${item.gramsPerPiece ?? '—'} | ${sources.length ? sources.join('<br>') : 'no verified value — the app asks the user'} |`,
  );
}

writeFileSync(join(root, 'src/data/seed/ingredients.json'), `${JSON.stringify(out, null, 2)}\n`);

const md = `# Ingredient library — sources

Generated by \`scripts/seed/build-seed.mjs\` from \`scripts/seed/ingredients.def.mjs\` and the USDA FoodData Central SR Legacy dataset (April 2018, CSV). Do not edit by hand.

- **Density** (g/ml) = USDA household portion weight ÷ its volume in US customary measures (1 cup = 236.588 ml, 1 tbsp = 14.787 ml, 1 tsp = 4.929 ml).
- **Piece weight** = USDA portion weight for one piece.
- Values are **approximate and editable** in the app. Items without a USDA reference have no value: the engine asks the user instead of guessing (TZ §5, §9).
- No prices are included.

${out.length} items · ${out.filter((i) => i.densityGPerMl).length} with density · ${out.filter((i) => i.gramsPerPiece).length} with piece weight.

| Key | Name | Density g/ml | Piece g | Source |
| --- | --- | --- | --- | --- |
${sourceRows.join('\n')}
`;
writeFileSync(join(root, 'docs/SEED_SOURCES.md'), md);
console.log(`ingredients: ${out.length}`);
