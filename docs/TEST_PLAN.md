# Test plan & "how to verify"

## Everyday commands

| Command          | What it checks                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `npm run dev`    | Web app at http://localhost:5173                                                                 |
| `npm run verify` | Everything CI runs: typecheck, lint, formatting, i18n keys, tests + coverage, build, bundle size |
| `npm test`       | Unit/component tests                                                                             |

## M0 — Skeleton

Automated (CI and `npm run verify`):

- Typecheck, lint (incl. "no literal UI text" and `domain` purity rules), Prettier.
- i18n: en/uk keys match; Ukrainian has one/few/many/other plural forms.
- Tests: language detection, Ukrainian/English plurals, live en↔uk switch, theme switch, statuses shown as words.
- Build + initial JS ≤ 300 KB gzip (M0: ~88 KB).

Manual (2 minutes):

1. `npm install` then `npm run dev`, open http://localhost:5173 (narrow the window or use phone emulation in DevTools).
2. With a Ukrainian browser language the app opens in Ukrainian; otherwise in English.
3. Switch **Language** — all texts change instantly, no reload.
4. Switch **Theme**: System / Light / Dark.
5. **Design preview** shows the approved Plum accent with the three result numbers.
6. Status chips show a word and an icon, not just colour.

## M1 — Calculation engine

Automated (`npm test`, CI):

- `src/domain/reference.test.ts` — **every row of the TZ §5 reference table** (chocolate cake): 7.175 · 31.875 · 45.54 · 46.00 / 30.71% · 55.47 · −1.875 / −6.25% / 13.75 · 24.11 · 35.25 / 50.36 · 3.3333 · 254.4 g / 265 g · 453.592 / 28.3495.
- `src/domain/cost.test.ts` — edge cases (yield ≤ 0, missing prices, zero-quantity lines, 90% waste cap, conversions that need density/piece weight), sub-recipes (cost, labour, cycles), `computeImpact` (flour price change moves the margin of three products), 100-line performance.
- `src/domain/pricing.test.ts` — rounding modes, tax, statuses, fees, JPY.
- `src/domain/parser.test.ts` — 43 ingredient lines in en and uk + unreadable lines.
- Coverage threshold: `src/domain/**` ≥ 90% (build fails below).
- Lint: `domain` cannot import React/Dexie/i18n or use `window`, `document`, `localStorage`, `fetch`.

Manual (1 minute): `npm run test:coverage` → see `src/domain` ≈ 98% lines; open `coverage/index.html` for details. There is no UI for the engine yet — it appears in M3.

## M2 — Data

Automated:

- `src/data/db.test.ts` — data survives closing/reopening the database; decimals stay exact and feed the engine; **migration test** (v1 → test v2 renames a field; snapshot taken before; fresh installs make no snapshot; only 3 snapshots kept).
- `src/data/repositories.test.ts` — price history on every price change, library ingredients without price, product from template (reuses ingredients), sub-recipe cycles rejected atomically, duplicate, delete + undo, channels, settings, and the engine end-to-end (flour price change moves three margins).
- `src/data/backup.test.ts` — export → import round trip (with photos); broken / foreign / newer / tampered files are rejected **without changing anything**; import keeps a snapshot of the previous data.
- `src/data/seed.test.ts` — ≥ 100 library items, en/uk names, no prices, every density has a USDA source, TZ reference densities, parser recognises library names; 10 templates, ≤ 8 lines, only library ingredients.
- `src/features/settings/BackupCard.test.tsx` — corrupted file shows a human message; a valid file asks before replacing.

Manual (3 minutes) — `npm run dev`, http://localhost:5173:

1. Press **"Add a sample product (test)"** → "Saved on this device: 1 products, 8 ingredients".
2. Reload the page (or close and reopen the browser) → the numbers are still there. Switch language/theme, reload → kept.
3. **Save backup file** → a file `assayla-backup-YYYY-MM-DD.json` is downloaded.
4. **Restore from file** with any other file (e.g. a photo or a text file) → "This is not an Assayla backup file. Nothing was changed." The app keeps working.
5. Add another sample product, then **Restore from file** with the backup from step 3 → confirmation "Replace all data with this file?" → **Cancel** changes nothing; **Replace my data** brings back 1 product.
