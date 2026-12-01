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

## M3 — First 3 minutes

Automated:

- `tests/e2e/first-minutes.spec.ts` (`npm run e2e`, also in CI on a Pixel-7-sized Chromium, production build):
  - uk: Welcome (Українська · UAH · Метрична) → «Торти й десерти» → 8 prices (comma decimals) → «Ваш час» → result **627,53 / 896,46 / 266,93**, not final (no box price) → current price 600 → «У мінусі», «Ваша година коштує більше…», **138,03 / год** → «Зберегти виріб» → home with the hint → reload keeps data → flour price 48 → 148 changes the cost to **657,53**.
  - en: skip every price → honest "not final" result, no dialog/paywall.
  - restarting onboarding does not create duplicate drafts.
- `src/App.test.tsx`: Welcome without sign-up, region sheet, language switch saved, home cards with status words, empty state.

Manual (5 minutes) — `npm run dev`, phone-sized window (DevTools device mode):

1. Open http://localhost:5173 in a fresh profile (or clear site data) → Welcome shows your language, currency and units → **Change** lets you switch them.
2. **Start** → pick a product type → enter a few pack prices (comma or dot), skip one → **Your time** → result.
3. Type a current price → status, verdict and real pay per hour change instantly.
4. **Save product** → Products with the hint → **Ingredients** → change a price → back to **Products**: the cost changed.

### Usability test with 3 people (TZ M3 acceptance: median ≤ 3 min)

Who: three home bakers/makers who have not seen the app (owner recruits). Device: their own Android phone (web build or the M8 test build) or a phone-sized browser window.

Before: clear site data / fresh install. Have the participant's real prices at hand (receipts, memory — whatever they normally use). Start a stopwatch when the participant first sees the Welcome screen; stop when the result screen shows the three numbers. Do not help; note where they hesitate.

Task given (read aloud, once): «Уявіть, що ви щойно встановили застосунок. Дізнайтесь, скільки вам коштує ваш найпопулярніший виріб і яку ціну варто ставити.»

| #   | Participant (initials, what they make) | Date | Time to result (mm:ss) | Skipped prices | Where they hesitated | Quote |
| --- | -------------------------------------- | ---- | ---------------------- | -------------- | -------------------- | ----- |
| 1   |                                        |      |                        |                |                      |       |
| 2   |                                        |      |                        |                |                      |       |
| 3   |                                        |      |                        |                |                      |       |

Median: ____ (target ≤ 3:00). After the task, ask: «Чи повірили б ви цим числам? Чого не вистачило?»

## M4 — Product editor

Automated:

- `src/domain/scenarios.test.ts` — hidden costs (reference cake: 2.20 of 31.875 = 6.9%), scaling, what-if (discount, ±20% prices, batch ×2 spreads utilities), shopping list (packs, losses, merging units, sub-recipes, unpriced items), agreement with the engine.
- `src/features/products/ProductScreen.test.tsx` — **UI numbers equal the engine** for the TZ reference cake ($31.88 / $45.54 / $13.75 at $30, "Losing money", −6.3%, hidden 6.9%); text entry ("2 cups milk" → `2 cup · Milk · $0.58`, unreadable text → manual form); remove line + Undo; what-if discount; checklist (delivery +2.00, +15% time); ×2 shopping list ("Butter: 400 g (2 packs) — $6.00", total $16.75); duplicate; delete + Undo.
- `tests/e2e/editor.spec.ts` — the same flow in Ukrainian on a phone viewport.

Manual (5 minutes) — open any product from **Products**:

1. **Add ingredient** → type «2 склянки молока» → the line shows «2 склянка · Молоко · ?» → enter the pack price → the cost appears → **Add** → the numbers at the top change.
2. Type nonsense («трохи любові») → a manual form appears instead of an error.
3. Tap a line → change the amount, or **Remove** → **Undo** within 5 s.
4. **Costs** → switch on «Енергія, газ, вода», enter an amount → «Приховані витрати = N%» changes.
5. **Sales channel** → pick «Маркетплейс» → **Комісія** → 15% → the recommended price rises.
6. **What if?** → move the sliders → "Now / Then" table; leave and come back — nothing was saved.
7. **⋮ → Make more & shopping list** → ×2 → **Copy** → paste into a messenger.
8. **⋮ → Duplicate**, then **⋮ → Delete** → **Undo**.

## M5 — Ingredients & price impact

Automated:

- `src/data/impact.test.ts` — **a flour price change changes the margin of three products** and marks only them; the mark keeps the cost before the first unseen change; marking doesn't reorder products; clearing; no mark when no cost moved; sequential-session comparison.
- `src/domain/units.test.ts` — price per kg/l/piece; cup weight ↔ density.
- `src/features/pantry/IngredientsScreen.test.tsx` — per-kg prices, search, "not updated for a while"; impact sheet for 3 products (Bread: cost $1.00 → $2.00, margin 80% → 60%, price for 30% $2.86); **Set price**, badges for the rest on Home; **Apply new prices (3)**; sequential update with **Same price**; cup weight → density.
- `tests/e2e/first-minutes.spec.ts` — after onboarding, flour 48 → 148 shows «Собівартість 627,53 → 657,53», «Маржа -4,6% → -9,6%», and the card shows «Ціни змінилися».

Manual (4 minutes):

1. Create 2–3 products that use flour (templates: cake, cookies, gingerbread) and give them current prices.
2. **Ingredients** → flour → change the pack price → the **Price change impact** sheet lists the products with old → new cost and margin.
3. **Set price** on one → "Price updated"; close the sheet → on **Products** the others show «Ціни змінилися» → open one → the banner offers the new price or **Got it**.
4. **Ingredients → Update prices** → walk through: change one, **Same price** for another, **Finish** → one impact sheet.
5. Sort by «Давно не оновлювали»; search «цук».

## M6 — Customer card

Automated:

- `src/features/share/pdf.test.ts` — the hand-written PDF is valid (header, every xref offset points at its object, JPEG bytes intact, 595 × 744 pt page for 1080 × 1350).
- `src/features/share/Card.test.tsx` — long names shown in full in all 3 styles (font shrinks, words wrap); only switched-on parts appear; Free mark; Cyrillic file names; uk card screen: price 950,00, ingredients, style and brand saved.
- `tests/e2e/card.spec.ts` — uk: long name fits inside the card, **PNG 1080 × 1350** and **PDF** files are produced; en: Minimal style exports, no zero price on the card.

Manual on a phone (5 minutes) — open the web app on your Android phone (same Wi-Fi: `npm run dev -- --host`, then http://<computer-ip>:5173) or wait for the M8 test build:

1. Product → **Поділитися карткою** → switch styles, turn on «Склад», add a photo, fill «Ваш бренд».
2. **Поділитися картинкою** → the Android share sheet opens → send to yourself in a messenger → the picture opens and looks like the preview.
3. **PDF** → open the file on the phone.
4. Rename a product to something very long (2 lines+) → the whole name is on the card.
5. Switch the language to English and check the card again.

## M7 — Pro (Mock billing)

Automated:

- `src/features/paywall/Pro.test.tsx` — 7-day offline cache (6 cases); 4th product → paywall (reason, demo banner, close, "basic calculation free", yearly + 7-day trial) → **demo purchase lifts the limit** and records `trial_started`; closing keeps the limit and the 3 products; **no paywall before the first result**; card PDF and "remove the mark" are Pro, Pro hides the mark; sub-recipes and channel comparison are Pro and work with Pro; price history is Pro; soft offer once after the 3rd saved result; Settings restore + hidden test switch.
- `src/domain/scenarios.test.ts` — channel comparison prices match the S formula (45.5357 / 55.4741 / 70.8333).
- `tests/e2e/pro.spec.ts` — uk: 3 products (Free) → «Новий виріб» → paywall → «Спробувати безкоштовно» → «Pro увімкнено» → the 4th product can be created.
- `tests/e2e/card.spec.ts` — PDF opens the paywall first, works after the demo purchase.

Manual (5 minutes):

1. With 3 products: **Новий виріб** → paywall; close it → nothing changed.
2. Product → **Поділитися карткою** → **PDF** / «Прибрати позначку» / **Додати логотип** → paywall with the right reason.
3. Product → **Склад → Додати частину (Pro)**, **Канал продажу → Порівняти канали (Pro)**; Ingredient → **Історія цін (Pro)** → paywall.
4. Paywall → **Спробувати безкоштовно** (demo) → everything above works; the card has no mark.
5. **Налаштування** → tap «Версія 0.7.0» five times → «Тест: Pro увімкнено» switch → turn Pro off/on.
6. Offline cache is covered by unit tests (real 7-day expiry can only be checked on a device with the store — M8).

## M8 — Android

Automated (CI job `android`): `npm run android:sync` → `assembleDebug` + `bundleRelease` → **AAB ≤ 20 MB** (currently 6.9 MB); the debug APK is uploaded as a build artifact.

Done on the emulator (Pixel 7 profile, Android 16 / API 36.1, 2026-11-29): APK installs; splash with the brand mark; Welcome; back button returns from "What do you make?"; quick prices with the numeric keyboard (comma and dot keys); result; save; card → **Share picture** opens the Android share sheet with the card image; insets correct under the status bar and above the gesture bar.

On a real phone — see the checklist in `docs/RELEASE.md §6` (owner, 3 devices in M9).

Install the debug build on your phone without Play: download `assayla-debug-apk` from the latest CI run (Actions → run → Artifacts), or `npm run android:apk` and

```powershell
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Design v3 "Pastel" + languages

Automated: `npm run verify` (incl. `i18n:check` for 6 locales), unit tests for parser in all 6 languages with the real library (`src/data/parser-languages.test.ts`), plurals for ru/pl/de/es, `costShares`, greeting by name, language select; e2e first-minutes now enters a name and expects «Привіт, Оксано!».

How to check by hand (`npm run dev`, phone size):

1. Welcome → type a name → Start → "What do you make?" shows 4 groups with 23 pastel cards (e.g. Медовик, Бенто-торт, Вареники з сиром, Піца Маргарита).
   1a. Pick «Домашній хліб» → "1 з 6" → «+ Додати складник» → type «50 г кунжуту» → Додати: the counter becomes "1 з 7", flour stays on screen; skip to the end — the last question is «Кунжут — скільки коштує пачка?».
2. Finish the flow: the result shows the product picture over a peach price card, the "Where the money goes" bar with words and %, mint and lavender tiles.
3. Save → Home: wordmark, «Привіт, {name}!», 2-column pastel cards with price and a heart with the margin.
4. Settings → Appearance: switch Light / Dark / System — whole app changes at once; change the name — Home greeting changes.
5. Settings → Language: try each of the 6 languages; texts, number format and ingredient names change; type an ingredient line in that language in the product editor ("2 EL Zucker", "300 g de harina", "200 g mąki", "300 г муки").
6. Android: new launcher icon (price tag), themed icon on Android 13+ (long-press home → Wallpaper & style → Themed icons), splash shows the tag.

## M9 — Quality & release

Automated:

```powershell
npm run verify          # + store listing limits
npm run e2e             # + a11y (WCAG AA light/dark, 200% font, 48 dp), offline (internet blocked)
npm run store:screenshots   # 6 languages × 7 screenshots → builds/store-screenshots/
```

By hand: `docs/QA_CHECKLIST.md` on 3 phones (cold start < 2 s, TalkBack, sharing, purchases with a licence tester, airplane mode) and the 3-person usability test (median ≤ 3 min).

## 1.0.1 — weight, paste, reminders

Automated: unit tests for `portionPrices`, `ingredientsWeightPerUnit`, `splitRecipeLines`/`parseRecipeText` (uk/en/es pastes), `costTrend`, `nextReminderDate`; App tests for the reminder card (native parts mocked) and the 30-day trend; e2e `tests/e2e/weight-and-paste.spec.ts`.

By hand on a phone (`builds/Assayla-1.0.1-debug.apk`, installs over 1.0.0):

1. Product result → «Продаєте на вагу чи шматочками?» → weight 1200 г, 12 portions → "… за кг · … за порцію" under the price; card → "Ціна на картці: За кг".
2. Editor → «Додати складник» → paste a recipe from Notes/Telegram (several lines) → preview → «Додати N складників».
3. Home (after the first tip is closed) → «Ціни в магазинах змінюються» → «Нагадувати» → allow notifications. To see it sooner: Settings → Reminders shows the choice; the reminder comes 2 weeks after the last price update at 10:00 (tap → "Update prices").
4. Change a price, wait/adjust dates in a backup to see the 30-day trend card.

## 1.0.2 — photo framing, voice

Automated: `card-layout.test.ts` (drag/arrow math), CardView photo modes, number words in 6 languages, e2e `tests/e2e/photo.spec.ts` (upload → whole photo → drag → zoom → reload keeps it → export).

On a phone (`builds/Assayla-1.0.2-debug.apk`): product → «Поділитися карткою» → add a portrait photo → «Ціле фото» shows it whole; «Заповнити рамку» → move it with a finger, zoom → share the picture. Product editor → «Додати складник» → microphone → say «два яйця» / «триста грам борошна» → the line appears and is recognised.

## 1.0.3 — reminders, Settings confirm, photo gestures

Automated: `reminders.native.test.ts` (Capacitor plugin proxy — the 1.0.2 bug), `card-layout.test.ts` (drag any direction, pinch zoom around the fingers, rounding, keys), e2e `photo.spec.ts` (sideways drag, two-pointer pinch, slider, reload keeps it, export), Settings confirm test.

On a phone (`builds/Assayla-1.0.3-debug.apk`): Settings → Reminders → «Кожні 2 тижні» → Android asks for notifications → allow → the switch stays on «Кожні 2 тижні»; «Щомісяця» likewise; deny → toast and «Вимкнено». Settings → change a number → «Підтвердити» → «Зміни збережено ✓», back on Products. Card → photo → move it left/right/up/down with one finger, spread/pinch two fingers → zooms; share the picture → placement matches.

## 1.0.4 — whole photo by default

Automated: `images.test.ts` (edge colour: plain backdrop, camera noise, busy edges), CardView edge-colour fill, e2e `photo.spec.ts` (a new photo is whole with its backdrop colour around it).

On a phone (`builds/Assayla-1.0.4-debug.apk`): card → add a square or portrait product photo on a plain background → it appears whole, the sides in the same colour as the photo background; a photo with a busy background → whole, sides softly blurred.

## 1.0.5 — card packing

Automated: `card-fit.spec.ts` (all three styles, full content: price whole and centred, photo not over the name), `card-layout.test.ts` (squeeze levels).

On a phone (`builds/Assayla-1.0.5-debug.apk`): card with a photo, description, ingredients, weight and brand → in «Класичний», «Мінімалізм», «Яскравий» the price is whole and centred, no half-cut lines, the photo doesn't cover the name; share the picture → same as the preview.

## 1.0.6 — Home views, sections, own tiles, search

Automated: `picker.test.ts` (12 sections, every template once with a picture, edits, own items, search incl. phrases), `TemplatePicker.test.tsx` (folded → open → create; search → create «…»; own tile from your product → copy; rename/picture/hide/show; Home tiles S/M/L, list, table remembered), `seed.test.ts` (78 templates, ≤ 8 items, library only), e2e: every flow opens a section first; `first-minutes` checks the 12 sections and search; a11y covers an open section, the own-tile sheet, list and table.

On a phone (`builds/Assayla-1.0.6-debug.apk`): Home → switch tiles / list / table, −/+ and pinch on tiles; New product → open/close sections, search by typing and by the microphone, «+ Свій виріб» based on your product, «Змінити плитки» → rename, picture, hide, show again.

## 1.0.7 — suggestions, bigger library

Automated: `suggest.test.ts` (removed template lines first with template amounts; never what is already there; name in any language; similar ingredients; packaging; candles; fallback basics), `SuggestSheet.test.tsx` (nothing pre-ticked, add two → lines added without prices), seed (292 items, USDA references resolve), a11y on the suggestions sheet.

On a phone (`builds/Assayla-1.0.7-debug.apk`): product → «Склад» → «Підказати складники» → tick 2–3 → «Додати вибране» → they appear, prices asked; «Упаковка» → «Підказати упаковку»; a new empty product named e.g. «Пельмені» → suggestions make sense. Add an ingredient by typing a new library item (e.g. «200 г кураги», «1 ст. л. паприки») → recognised.

## 1.0.8 — wording, delete choice, own sections

Automated: picker (order, move, own/hidden sections), TemplatePicker (new section + own tile in it; ⋮ menu: move, delete, Undo, bring back; 2-second hold), ProductScreen (delete only the product / with its ingredients — shared stay, Undo), all flows use the new labels.

On a phone (`builds/Assayla-1.0.8-debug.apk`): quick prices shows «Готуємо: …» and «Кількість / Ціна / Ціна у чеку»; delete a product «Виріб і його інгредієнти» → pick it again → quick prices asks again; «Над чим працюємо?» → «Новий розділ», hold a section 2 s → move / delete.

## 1.0.9 — ingredients first for empty products

Automated: TemplatePicker test — own tile "Суп" → «Що входить у «Суп»?» → suggestions → «Далі — ціни» → prices one by one → «Ваш час»; a template still starts with prices.

On a phone (`builds/Assayla-1.0.9-debug.apk`): «Свій виріб» without «Почати з» → tap it → ingredients page first; search «Кекс бабусин» → «Створити» → the same.
