# Decisions log

Format: date · decision · reason. Every dependency has an entry (TZ §3).

## Process

- 2026-11-29 · One branch per milestone (`m0-skeleton`, `m1-engine`, …), merged to `main` after the owner accepts the milestone report. · Owner sees and accepts each stage.
- 2026-11-29 · External accounts (Firebase, RevenueCat, Play Console) are stubbed (`NoopAnalytics`, `MockBilling`) until M7–M8. · Not needed to build and test the core.
- 2026-11-29 · GitHub repository `serhii0477-png/-Assayla` (public) is the CI host. · Public repo → never commit secrets, keystores, `google-services.json`, `.env`.
- 2026-11-29 · Owner approved design: accent **Plum** (`#7B3F8F` / dark `#C9A0DC`), icon concept **1 — coin + balance beam**. Other accent candidates removed from code. · M0 acceptance.
- 2026-11-29 · Node.js 26 LTS (`.nvmrc`), npm. · Current LTS; npm ships with Node.

## Stack & dependencies (M0)

| Package                                                                              | Why                                                                   |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `react`, `react-dom` 19                                                              | UI (TZ: React 18+; 19 is current stable).                             |
| `i18next`, `react-i18next`                                                           | i18n; language switch without reload.                                 |
| `lucide-react`                                                                       | The single icon library; tree-shaken per icon.                        |
| `vite`, `@vitejs/plugin-react`                                                       | Dev server and build.                                                 |
| `typescript` 6                                                                       | `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`. |
| `tailwindcss` 4, `@tailwindcss/vite`                                                 | Styling; tokens exposed via `@theme inline` from CSS variables.       |
| `eslint`, `@eslint/js`, `typescript-eslint`, `globals`                               | Lint, type-aware rules.                                               |
| `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`                           | React correctness.                                                    |
| `eslint-plugin-i18next`                                                              | Enforces "no UI text in components" (`no-literal-string`, JSX text).  |
| `prettier`                                                                           | Formatting.                                                           |
| `vitest`, `@vitest/coverage-v8`, `jsdom`                                             | Unit tests, coverage (domain ≥ 90% from M1).                          |
| `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event` | Component tests.                                                      |

Note: `typescript-eslint` 8.74 declares `typescript < 6.1`; TS 6.0.3 is inside the range.

## Architecture & rules

- 2026-11-29 · i18n plurals use i18next's built-in CLDR rules (`_one/_few/_many/_other`, via `Intl.PluralRules`) instead of the `i18next-icu` plugin. · Same correctness for Ukrainian plurals, ~15 KB smaller, simpler JSON. `scripts/check-i18n.mjs` verifies key parity and that every locale has all its plural categories.
- 2026-11-29 · `domain` purity enforced by ESLint (`no-restricted-imports`, `no-restricted-globals`). · TZ §3 rule is checked, not just written.
- 2026-11-29 · CSP is injected only into the production `index.html` (Vite plugin). · Dev server needs inline scripts for Fast Refresh.
- 2026-11-29 · System font stack, no bundled web font. · Zero download, Cyrillic + tabular figures available on Android (Roboto). Revisit for PNG export in M6 if rendering differs.
- 2026-11-29 · Until the Settings record exists (M2), the chosen language is kept in `localStorage` (wrapped in try/catch). · Temporary; moves to Dexie settings in M2.
- 2026-11-29 · `applicationId` = `com.assayla.app`, only in `src/config.ts`. · Placeholder until the owner confirms; irreversible after first Play upload.
- 2026-11-29 · Initial JS budget checked in CI (`scripts/check-size.mjs`, ≤ 300 KB gzip). · TZ §10.

## Product defaults (from PLAN.md §5, apply when the code lands)

- Parser keeps the unit as typed (`1,5 кг` → 1.5 kg); "1500 g" in the TZ table is verified as equivalent mass.
- Free "1 channel" = one sales channel per product; channel comparison is Pro.
- Templates don't use sub-recipes (Pro), so Free users get complete templates.
- `.99` rounding = smallest `X.99` ≥ price.
- Currency change never converts amounts; a warning is shown.
- Decimals stored in IndexedDB as strings.

## M1 — Calculation engine

Dependency: **`decimal.js`** — exact decimal arithmetic for money and quantities (TZ §3). Used through an isolated clone (`src/domain/decimal.ts`: precision 20, `ROUND_HALF_UP`).

Where the TZ leaves room, the engine does this (all covered by tests):

- 2026-11-29 · **Parser keeps the typed unit** (`1,5 кг` → 1.5 kg; the TZ's "1500 g" is checked as an equal mass). · The person sees exactly what they typed.
- 2026-11-29 · **Parser is a local rule set + small stemmer** (Ukrainian noun/adjective endings, English plurals) and a unique-only one-letter fuzzy match (`цукру` ↔ `цукор`, `воску` ↔ `віск`). Never picks between two candidates. A line it can't read returns `null` → manual form. · TZ: no AI, no errors for unreadable lines.
- 2026-11-29 · **`currentPrice` is what the customer pays.** With "prices include tax", margins are computed on `price / (1 + tax)`. · Matches how makers think about their price.
- 2026-11-29 · **Rounding applies to the customer price** (incl. tax when included), always upwards; the result carries the actual margin after rounding. `none` keeps the exact price, which is shown rounded half-up to the currency (55.4741… → 55.47, as in the TZ table). For currencies without minor units, `0.5` and `.99` behave like `1`.
- 2026-11-29 · **Sub-recipe labour counts as the maker's work.** A sub-recipe line costs its unit cost × quantity (TZ), and its labour and hours flow into the parent's `L` and `t`, so "real hourly pay" isn't understated for products with creams/fillings. Overhead % applies to Σ line costs including sub-recipe lines, exactly as the TZ formula.
- 2026-11-29 · **Sub-recipe quantity** can be in any unit of the same dimension as its yield (200 g or 0.2 kg of a 500 g yield). A different dimension is an issue, not a guess.
- 2026-11-29 · **Missing data never blocks the calculation**: missing prices, missing density/piece weight, deleted ingredients and broken sub-recipes are listed as `issues`, the result is `complete: false`, and other lines are still costed. Only an invalid yield, a cycle or an unknown recipe make the calculation fail.
- 2026-11-29 · **Status comparison tolerance**: margins are compared to the target at 10 decimal places so the exact recommended price is always "good", never "careful" because of the 20th digit.
- 2026-11-29 · **Purchase quantity ≤ 0** counts as "no price".
- 2026-11-29 · **Performance**: a 100-line product is analysed well under 16 ms (test in `cost.test.ts`).

## M2 — Data

Dependencies:

| Package                | Why                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `dexie`                | IndexedDB with versioned schema, transactions (TZ §3).                                            |
| `dexie-react-hooks`    | `useLiveQuery`: screens re-render when data changes; no duplicate state in Zustand.               |
| `zod`                  | Validation of imported backups. Loaded lazily with the backup module (not in the initial bundle). |
| `nanoid`               | Short unique ids (TZ §4).                                                                         |
| `fake-indexeddb` (dev) | IndexedDB in unit tests.                                                                          |

- 2026-11-29 · **Records store decimals as strings**; `mappers.ts` converts to domain `Decimal`. No money ever passes through `number`.
- 2026-11-29 · **Migrations**: `MIGRATIONS` list in `src/data/db.ts`; every data migration first copies all tables into `snapshots` (last 3 kept). An import also snapshots the current data first. · TZ §10 "snapshot before migration", and an accidental import can be recovered.
- 2026-11-29 · **The ingredient library is a catalogue, not user data.** It is bundled (`src/data/seed/ingredients.json`) and only the ingredients a person uses are copied into their database (with `seedKey`, without price). Library names follow the interface language until the person renames the ingredient.
- 2026-11-29 · **Library sources**: density and piece weight come only from USDA FoodData Central SR Legacy household measures (April 2018 CSV), computed by `scripts/seed/build-seed.mjs` (density = portion grams ÷ US-customary volume). Every value carries its USDA `fdcId`; the full table is in [`SEED_SOURCES.md`](SEED_SOURCES.md). 107 items, 59 with density, 10 with piece weight. Items without a USDA value (waxes, oils for candles/soap, chocolate bars, etc.) have none, and the app asks the person instead of guessing. Results match the TZ reference values (flour 0.528, sugar 0.845, butter 0.959, milk 1.031, honey 1.433, water 1.000 g/ml, egg 50 g).
- 2026-11-29 · **Templates** (10) use only library ingredients, ≤ 8 lines incl. packaging (fits quick price entry), no prices, hidden time = the user's default (15%).
- 2026-11-29 · **Channel presets** are stored with `presetKey` and an empty name; the name is translated at display time ("Direct sales" / «Прямі продажі»…).
- 2026-11-29 · **Language and theme now live in Settings** (replaces the M0 `localStorage` stopgap). If IndexedDB is blocked, the app still opens with device defaults and simply doesn't save.
- 2026-11-29 · **Default settings from the device locale**: currency by region (eurozone → EUR, UA → UAH, PL → PLN, US → USD, GB → GBP, …; language fallback uk → UAH), unit system US/UK/metric, cup 240 ml for US else 250 ml. Hourly rate starts at 0 and is asked in onboarding ("Your time"). Prices include tax by default (typical for small sellers), tax itself is off.
- 2026-11-29 · Repository errors are named `RecordNotFoundError` / `CycleError` — Dexie rewraps errors named like DOM exceptions (`NotFoundError`).
- 2026-11-29 · Initial JS is now ~144 KB gzip (Dexie + data layer + library); budget 300 KB.

## M3 — First 3 minutes

Dependencies:

| Package                  | Why                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `wouter`                 | Tiny router (~2 KB) with hash location — works in the browser, any static host and the Capacitor WebView; history drives the Android back button (M8). |
| `@playwright/test` (dev) | E2E of the first-3-minutes path on a phone viewport, against the production build (so CSP and lazy chunks are tested too).                             |

- 2026-11-29 · **Hash routing** (`#/p/:id/result`). · No server rewrites needed anywhere; deep links survive reloads.
- 2026-11-29 · **The product is created when a template is chosen**, then autosaved at every step (TZ: autosave). It is marked as the onboarding draft; restarting onboarding replaces the draft instead of piling up copies. "Save product" finishes onboarding.
- 2026-11-29 · **Quick price entry asks one ingredient per screen**, only those without a price, with the library pack size prefilled (e.g. "1000 g"). The list is frozen at the first answer so it doesn't reshuffle; buttons are blocked while a price is saved, so a fast double tap can't put a price on the next item. Empty price = skip.
- 2026-11-29 · **"Your time"** saves minutes to the product and the hourly rate to Settings (it is the person's rate, used by all products). Hidden time (+15% by default) is explained in the hint.
- 2026-11-29 · **Result screen**: until a current price is entered, the third number is "pay per hour at the recommended price" (clearly labelled), so the screen never shows an empty slot. With a current price it shows the real pay per hour at that price, the status chip (word + icon + colour), margin, a one-sentence verdict, and "Your hour costs more than you earn" when H < R.
- 2026-11-29 · **Not-final results** list the missing prices by name and offer "Enter missing prices"; the recommended price is labelled "(not final)" (TZ §5).
- 2026-11-29 · **Time to first result** is measured from `settings.firstLaunchAt` and sent once as `first_result_seen {seconds}` to the `Analytics` abstraction (no-op until M8).
- 2026-11-29 · **Ingredients and Settings tabs are basic in M3** (price edit sheet; profile numbers, region, theme, backup) so the "change an ingredient price" hint works end-to-end; full screens come in M4/M5.
- 2026-11-29 · Forms take their initial values via props/`key` instead of effects (React 19 lint rule `set-state-in-effect`).
- 2026-11-29 · Initial JS ~160 KB gzip.

## M4 — Product editor

- 2026-11-29 · **Product screen** `#/p/:id`: pinned block with the three numbers (cost, recommended price, pay per hour) + status, then current price, target-margin slider (per-product override; the hint says when it follows Settings), and accordions: Ingredients, Packaging, Work & time, Costs, Sales channel, What if?. Menu: duplicate, make more & shopping list, delete. Home cards open this screen; the result screen stays the end of the first-3-minutes flow.
- 2026-11-29 · **Text entry** (feature 4) uses the M1 parser with a lexicon of the person's ingredients first, then the library. The recognised line is previewed as "300 g · Flour · 0.60"; a new ingredient asks only for the pack price (library pack size prefilled) — optional. Unreadable text opens a small manual form (amount, unit, name), never an error. The sheet stays open to add several lines in a row.
- 2026-11-29 · **Editing a line** edits the line (amount/unit) and, clearly marked, the ingredient itself (pack price, losses %) because those apply to all products.
- 2026-11-29 · **"What did you forget?" checklist** (feature 3) maps to the data model without new fields: packaging → packaging lines; energy/gas/water → `utilitiesPerBatch`; delivery → a custom packaging line (`id: "delivery"`, cost per item); platform fee → sales channel; **losses & other overheads → `overheadPct`** (% of ingredient cost, as in the TZ formula); shopping & cleaning → `hiddenTimePct`. "Hidden costs = N% of the cost" = (packaging + utilities + overheads + hidden-time labour) ÷ batch cost — `hiddenCosts()` in `domain`.
- 2026-11-29 · **What if?** (feature 5) — `whatIf()` in `domain`: discount 0–30% on the current price (or the recommended one if there is none), all ingredient prices ±20%, batch ×0.5…×5 (ingredients, yield and active time scale; packaging stays per item, utilities per batch — so bigger batches show the saving). Shows now vs. then for price, profit per item, margin, pay per hour, profit per batch. Never saved.
- 2026-11-29 · **Make ×N / shopping list** (feature 6) — `shoppingList()`: needs are merged per ingredient in its purchase unit, include losses, show packs to buy (rounded up) and cost; sub-recipes are expanded; custom lines listed with their cost. Copy/share as text via the Web Share API (Android share sheet in the WebView), clipboard as fallback.
- 2026-11-29 · **Delete with Undo for 5 s** (TZ §6) for products and lines, via a tiny toast store (`ui/toast.ts`).
- 2026-11-29 · Sub-recipe lines are supported by the engine and the shopping list, but adding them in the editor comes with Pro (M7), where opening sub-recipes is a paywall trigger.
- 2026-11-29 · Bug fixed during M4: the bottom sheet re-focused itself on every re-render, stealing focus from inputs (typing stopped after one character, Enter didn't submit). The sheet now focuses once when opened.

## M5 — Ingredients & price impact

- 2026-11-29 · **Ingredients screen**: search (also by library names in both languages), sort by name or "not updated for a while" (no price first, then oldest), price **per kg / l / piece** (`pricePerBasis()` in `domain`) so packs of different sizes compare, "updated N days ago" (older than 30 days is highlighted). Primary action: **Update prices**.
- 2026-11-29 · **Editing an ingredient autosaves** (TZ §6) — name, pack, price, losses, weights. A price/pack change runs `updateIngredientsWithImpact()` and opens the impact sheet if any product's cost moved.
- 2026-11-29 · **"How much does a cup weigh?"** — the person answers in grams for their cup size (240/250 ml); the app stores density (`densityFromCupGrams()`), and offers the USDA library value as the placeholder ("approximate, change if yours differs"). Same for one piece.
- 2026-11-29 · **Price change impact** (feature 2): `markImpact()` compares all product costs before/after and stores `priceAlert { since, unitCostBefore }` on affected products **without touching `updatedAt`** (the home order stays). The sheet shows cost old → new, margin old → new at the current price (colour by status), the price that restores the target margin, **Set price** per row, and **Apply new prices (N)** for all products that have a current price. Prices are rounded to the currency when applied.
- 2026-11-29 · **"Prices changed" badge** stays on product cards until the person sets the price (sheet or banner) or taps **Got it** on the product's banner ("Ingredient prices changed: cost X → Y"). Closing the sheet keeps the badges as a to-do list.
- 2026-11-29 · Changing a pack price **inside a product** also marks the _other_ products that use the ingredient (not the one being edited).
- 2026-11-29 · **Sequential update mode** (`#/ingredients/update`): one ingredient per screen, oldest first, shows the previous price and when it was set; **Same price** confirms it (moves the date, no history point), **Skip**, **Finish** at any time; one impact sheet for the whole session.
- 2026-11-29 · **Price history** is recorded on every price/pack change since M2; the ingredient sheet shows the last points per kg/l/piece and a small SVG line (no chart library). It becomes Pro in M7 (TZ §8); recording stays free.
- 2026-11-29 · Deleting an ingredient shows where it is used and offers **Undo**; products keep working and report the missing ingredient.

## M6 — Customer card

Dependency: **`html-to-image`** — renders the card DOM to PNG/JPEG. Loaded lazily on export (not in the initial bundle).

- 2026-11-29 · **No PDF library.** The card is a picture, so `features/share/pdf.ts` writes a minimal valid PDF 1.4 by hand (one page, the card as a JPEG/DCTDecode image, A4 width) — ~60 lines instead of ~100 KB of jsPDF. Covered by tests (header, xref offsets, image bytes).
- 2026-11-29 · **Card size** 360 × 450 CSS px, exported ×3 → **1080 × 1350 px** (4:5 — Instagram feed and messengers). The preview is the same element scaled to the screen width, so what you see is what is exported.
- 2026-11-29 · **Three styles**: Classic (photo or a soft band with the first letter), Minimal (serif, framed), Bold (plum background, round photo). Fixed palettes, not theme tokens — the image looks the same in light and dark mode.
- 2026-11-29 · **Long names are never cut**: the font size steps down with the name length (34 → 16 px) and words wrap anywhere; tested in all three styles and in e2e (heading fits inside the card).
- 2026-11-29 · **What to show**: price, ingredients (names of the product's ingredient lines), weight/size (free text, e.g. "1,2 кг", "коробка 12 шт" — the app can't know the finished weight), optional short description. Options are saved per product (`recipe.card`); brand (name, contact, logo) is global (`settings.brand`).
- 2026-11-29 · **Price on the card** = the current price, otherwise the recommended one; a warning appears if it is not final; a zero price is never shown.
- 2026-11-29 · **Photo** of the product: chosen on the card screen, stored as a ≤ 400 px JPEG Blob (TZ §4); the logo as a ≤ 256 px PNG data URL inside Settings, so both travel with the JSON backup.
- 2026-11-29 · **Share**: Web Share API with the file (Android share sheet in Chrome / the WebView), otherwise a download. In M8 the Capacitor Share + Filesystem plugins take over on Android. ≤ 3 taps: product → **Share card** → **Share picture** → app in the share sheet.
- 2026-11-29 · **Free mark** "made with Assayla" is shown unless Pro is active; PDF, logo and no-mark become Pro gates in M7 (TZ §8).
- 2026-11-29 · CSP `connect-src` now allows `blob:` and `data:` (the exporter inlines the photo and logo).

## M7 — Pro

Dependencies:

| Package                              | Why                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------- |
| `@capacitor/core` 8                  | Platform detection (`Capacitor.isNativePlatform()`); the rest of Capacitor comes in M8. |
| `@revenuecat/purchases-capacitor` 15 | Google Play Billing via RevenueCat (TZ §3). Imported lazily, only on Android.           |

- 2026-11-29 · **`BillingService`** (`src/services/billing`): `init / getOffers / purchase / restore / isPro / subscribe`. `RevenueCatBilling` on Android when `VITE_REVENUECAT_ANDROID_KEY` is set at build time; otherwise `MockBilling` (dev, web demo). Entitlement `pro`; products `pro_monthly`, `pro_yearly`, `pro_lifetime` (only with `FEATURE_FLAGS.proLifetime`). Android product ids may carry a base plan suffix (`pro_yearly:yearly`) — matched by prefix.
- 2026-11-29 · **Prices are never in code**: they come from the store offers. The mock shows clearly labelled `DEMO …` prices and a "Demo mode: no payment is taken" banner on the paywall.
- 2026-11-29 · **Offline**: the store's answer is written to `settings.proEntitlement { active, checkedAt }`; the app trusts it for **7 days** (`isProActive()`), then falls back to Free until the store answers again. Billing never blocks start-up.
- 2026-11-29 · **Free limits** (`config.ts`): 3 products (new and duplicates; existing products always keep working), 1 sales channel per product. **Pro**: unlimited products, sub-recipes ("parts", e.g. cream in a cake), channel comparison, price history, cards without the mark, with logo, PDF, price list. **Never limited**: cost, price, margin, real pay per hour, what-if, ingredients, packaging, price impact, backup (TZ §8).
- 2026-11-29 · **Paywall triggers** (TZ §8): 4th product; card PDF / logo / "remove the mark" / price list; opening sub-recipes, channel comparison or price history; and **once** a soft offer after the 3rd saved result. **Never before the first result** (the host renders nothing until `firstResultSeen`). One full page, benefit headline, three points, plans with the yearly one highlighted and its trial, "Try for free", "Restore purchases", terms and privacy links, a large close button; Escape closes.
- 2026-11-29 · **Lapsed Pro keeps the data**: sub-recipe lines keep being calculated, more than 3 products stay usable, the stored logo isn't printed on cards until Pro is back.
- 2026-11-29 · **Hidden test switch** (TZ §8 "hidden debug toggle"): Settings → tap the version 5 times → "Test: Pro on". Only with `MockBilling`; it never exists in a build with real billing.
- 2026-11-29 · **Channel comparison** (feature 9) — `compareChannels()` in `domain`: for each channel (plus "no fee") the recommended price by the S formula and profit/margin at the current price (or at that channel's recommended price).
- 2026-11-29 · **Sub-recipes in the editor**: "Add a part (Pro)" lists other products, excluding any that would create a cycle; quantity in the part's yield unit (or another unit of the same kind).
- 2026-11-29 · **Price list** (Pro): up to 12 products with their current (or recommended) prices, brand, PNG/PDF via the card exporter.
- 2026-11-29 · Legal links point to `https://assayla.app/terms` and `/privacy` (`config.ts → LINKS`); the owner publishes the pages (M9).
- 2026-11-29 · App version comes from `package.json` (`0.7.0`), injected by Vite.

## M8 — Android

Dependencies: `@capacitor/android`, `@capacitor/cli` (dev), `@capacitor/app` (back button), `@capacitor/share` + `@capacitor/filesystem` (share card / backup files), `@capacitor/haptics`, `@capacitor/splash-screen` — all v8, imported lazily.

- 2026-11-29 · **Requirements from official docs** (see `docs/RELEASE.md §1`): targetSdk **36** (Play requirement since 31 Aug 2026), minSdk 24, compileSdk 36 (Capacitor 8 defaults), AGP 8.13 / Gradle 8.14.3. **JDK 21** is required — the build fails with JDK 17 (owner approved installing Temurin 21).
- 2026-11-29 · **No `@capacitor/status-bar`.** On Android 15+/16 (edge-to-edge) `StatusBar.setBackgroundColor` no longer works (Capacitor docs). The core **SystemBars** API sets the icon style (light/dark with the theme); Capacitor injects `--safe-area-inset-*`, used through `--inset-*` CSS variables with an `env()` fallback for browsers. The window background matches the app background so bars blend in.
- 2026-11-29 · **applicationId in one place**: `src/app-id.ts` → `capacitor.config.ts` → generated `capacitor.config.json` → Gradle reads it. `namespace` (Java package) stays `com.assayla.app` and doesn't need to change with it.
- 2026-11-29 · **Version** from `package.json`; `versionCode = MAJOR*10000 + MINOR*100 + PATCH`.
- 2026-11-29 · **Signing**: release signing only when `android/keystore.properties` (git-ignored) or `ASSAYLA_*` env vars exist; otherwise an unsigned AAB (CI). Keystores, `google-services.json`, `.env` are git-ignored.
- 2026-11-29 · **Permissions**: INTERNET (+ ACCESS_NETWORK_STATE, BILLING from RevenueCat, VIBRATE from Haptics). No storage permission: files are shared through the system share sheet from the app cache.
- 2026-11-29 · **Android back button**: closes an open sheet/paywall first (they close on Escape), then goes back in the app; on root screens (Products, Ingredients, Settings, Welcome) moves the app to the background.
- 2026-11-29 · **Sharing**: card PNG/PDF and backup JSON → `Filesystem.writeFile` (cache) → `Share.share({ files })` → Android share sheet (Messages, Gmail, Drive, Photos, messengers…). Verified on the emulator.
- 2026-11-29 · **Icons & splash**: adaptive icon = the approved mark (coin + balance beam) as a vector on Plum, with a **monochrome** layer for Android 13 themed icons; PNG fallbacks for Android 7–7.1 rendered by `scripts/android/icons.mjs`. Splash uses the Android SplashScreen API (mark on the app background, light/dark) — Capacitor's default splash PNGs were removed. The splash is hidden by the app when the first screen is ready.
- 2026-11-29 · **Android Auto Backup stays on** (default). It backs up the app data to the person's own Google account, so a new phone restores products — not our cloud and not "cloud sync" (TZ v1 exclusion). Mention it in the privacy policy (M9).
- 2026-11-29 · Global base styles moved into `@layer base` so utilities override them (fixed a double focus ring on fields, visible on Android).
- 2026-11-29 · **Firebase Analytics/Crashlytics not added yet**: they need the owner's Firebase project (`google-services.json`) and the EU consent screen; `Analytics` stays a no-op until then (planned with M9 privacy work).

## Design v3 "Pastel" + 6 languages (branch `design-v3`)

Owner request 2026-11-29: take mockup variant 3 (pastel product cards with illustrations, greeting by name), add languages for an international audience incl. English, Ukrainian, Russian, and a light/dark theme switch in Settings. Owner chose **en, uk, ru, pl, de, es** and the **price tag with heart** icon.

- 2026-11-29 · **Palette** split into `--primary` (deep plum pill button, one per screen) and `--accent` (plum links/selection), plus six pastel tones that never carry status meaning. Status red/amber/green unchanged; all text pairs ≥ 4.5 : 1 in both themes (table in `docs/DESIGN.md`).
- 2026-11-29 · **Font Nunito** self-hosted (`@fontsource-variable/nunito`, OFL): rounded like the mockups, has Cyrillic + Latin Extended, works offline; Vite emits per-subset woff2 files, loaded by `unicode-range` only when needed.
- 2026-11-29 · **Illustrations** are hand-drawn inline SVG (stroke = `currentColor`), so they follow the theme and add no image files. Product picture/tone come from its template, else its kind (`src/ui/look.ts`).
- 2026-11-29 · **Result tiles stay full width** (not side by side as in the mockup) so result numbers keep ≥ 40 sp (TZ) even with long currency strings like «1 234,56 грн».
- 2026-11-29 · **"Where the money goes" bar** uses a new pure domain helper `costShares` (ingredients, packaging, own time incl. sub-recipes, utilities + overhead; parts add up to the unit cost exactly). Legend shows words and percentages, never colour alone.
- 2026-11-29 · **Greeting by name**: optional `settings.userName` (≤ 40 chars) asked on Welcome and editable in Settings. Stored as typed, so the person can write the form they like (e.g. Ukrainian vocative «Оксано»); empty → «Привіт!».
- 2026-11-29 · **Languages**: UI strings translated by me (Claude) for ru, pl, de, es with CLDR plural forms (`check-i18n` verifies keys and categories). Ingredient library (107 items) and templates got names + parser synonyms incl. common inflected forms (`scripts/seed/ingredients.i18n.mjs`, built into the seed). **Owner: a native speaker should proofread ru/pl/de/es before the store listing (M9).**
- 2026-11-29 · Parser: units for ru (грамм, стакан…), pl (łyżka, łyżeczka, szklanka, szt.), de (EL, TL, Tasse, Stück), es (cucharada, cucharadita, taza, unidad); Spanish "de" connector ("300 g de harina"); Russian adjective/noun endings in the stemmer. Language picker became a native select (6 options don't fit a segmented control).
- 2026-11-29 · Default currency by region extended (MXN, ARS, COP, CLP, PEN, KZT, GEL, RUB, BYN); by language: de/es → EUR when the region is unknown. Number formatting locales: ru-RU, pl-PL, de-DE, es-ES.
- 2026-11-29 · An i18next post-processor collapses a double dot after an abbreviation at the end of a sentence ("4 Stk.." → "4 Stk.").
- 2026-11-29 · **Bug fix (pre-existing)**: `settings.update({ draftRecipeId: undefined })` didn't clear the field (undefined was filtered out), so the first saved product still counted as a draft — its result screen offered "Save product" again and a repeated save counted towards the soft Pro offer. `undefined` now clears optional settings fields (test added).
- 2026-11-29 · **App icon** replaced: price tag + heart + sparkles on peach cream; adaptive vector + separate outline monochrome layer; launcher background and splash colours updated.
- 2026-11-29 · **"What do you make?" grew to 23 templates** (owner: "at least 10 more products for cooks"): +14 food templates — honey cake, bento cake, tiramisu, pavlova, macarons, brownies, blueberry muffins, cinnamon rolls, éclairs, homemade bread, varenyky with cottage cheese (yield in kg), syrniki, pizza Margherita, granola. Shown in 4 groups (Cakes & desserts · Baking · Home kitchen · Candles, soap & decor), all visible at once instead of 4 cards + "Other"; the list lives in `TEMPLATE_GROUPS` (`src/data/templates.ts`) and a test checks every template appears exactly once.
- 2026-11-29 · Templates keep the **≤ 8 items** rule (quick price entry stays short): cheap/optional items (baking soda, a cake board, lemon juice…) and water (≈ free, would add a price step) are left out; quantities are typical home-batch examples. Library +8 items: mascarpone, mozzarella, tomato passata, savoiardi, bento box, pizza box, food container, paper bag (no density needed — bought by weight or pieces). 8 new line illustrations.
- 2026-11-29 · **"+ Add ingredient" in quick price entry** (owner request): opens the editor's add-line sheet (typed line like «50 г кунжуту», library suggestions, optional pack price). The current step never moves (the queue is frozen first); an added ingredient without a price is asked at the end ("1 з 6" → "1 з 7").

## M9 — Quality & release

- 2026-11-29 · **Performance** (TZ §10): recomputing a 100-line product with mixed units takes **0.52 ms** (median, desktop CI-class machine) vs the 16 ms budget — `src/domain/performance.test.ts` keeps it honest. Initial JS 228 KB gzip (budget 300).
- 2026-11-29 · **Accessibility is tested automatically**: axe-core (`@axe-core/playwright`, dev only) runs WCAG 2.1 A/AA rules on 9 screens in light and dark themes; plus 200% font (no sideways scrolling) and touch targets ≥ 48 dp. Fixed on the way: number/search inputs were 40–44 px tall, channel options 44 px, the hidden version button 16 px; at 200% font long single words («Налаштування») widened the page (now `overflow-wrap: break-word` on text; automatic hyphenation was tried and dropped — it split ordinary words); tab labels truncate with "…" but keep their full accessible name.
- 2026-11-29 · **Offline is tested by blocking the internet** (`tests/e2e/offline.spec.ts`): template → prices → result → save → ingredient price change → card PNG → backup file all work and the app makes **zero** requests outside its own files.
- 2026-11-29 · **Privacy** (`docs/PRIVACY_POLICY.md` en/uk, `docs/DATA_SAFETY.md`): everything stays on the device; the only data that leaves it is purchase history for Pro via RevenueCat (per RevenueCat's official Data-safety guidance: Financial info → Purchase history, collected, not shared, encrypted in transit). No analytics in 1.0: Firebase needs the owner's project and an EU consent screen, and launching without it keeps the policy and the Data-safety form minimal — **owner decision** whether to add it in 1.1 (the event names from TZ §12 are already in code behind the no-op `Analytics`). Settings now link to the privacy policy and terms.
- 2026-11-29 · **Store listing in all 6 app languages** (TZ asked for en/uk; the app speaks 6, so the listing does too). `npm run listing:check` (part of `verify`) enforces 30/80/4000 characters.
- 2026-11-29 · **Screenshots are generated, not drawn**: `npm run store:screenshots` drives the real app with demo data in each language (labels from the app's own i18n files) at 1080×1920 (Play's ≤ 2:1 ratio; a 1080×2400 phone shot would be rejected). Output goes to the git-ignored `builds/` folder. The demo-billing note and DEMO prices are hidden on the Pro shot, because real prices come from Play.
- 2026-11-29 · Polish found via the screenshots: whole-number margin in the home-card heart (the exact value stays in the accessible label), the "Best value" badge no longer wraps, price and heart wrap on narrow cards with long currencies, customer cards without a photo show the product's line drawing instead of a letter.
- 2026-11-29 · Version **1.0.0** (versionCode 10000) as the first store build.
- 2026-11-29 · **Cold start not yet proven on a phone.** On this laptop's emulator (Android 16, debug build) the full cold start to the Welcome screen is 11–15 s: ~6 s process + WebView + Capacitor bridge (native, before any app code), ~6 s loading and running the JS. The same emulator needs 2.6 s to cold-start Android's own Settings app (a mid-range phone: ~0.5–0.8 s), so the emulator can't judge the "< 2 s on a 4 GB phone" target. **Owner: measure on real phones with the Play build** (`docs/QA_CHECKLIST.md` A2). If it misses, the prepared next steps are: load only the current language's strings (5 of 6 locale files are parsed now), defer the ingredient library until first use, and a release build with R8 for the native part.

## 1.0.1 — Sell by weight, paste a recipe, price reminders

Owner (2026-11-29): "start with 1, 2 and 4" from the improvement list; each new test build gets the next version and is saved as `builds/Assayla-<version>-debug.apk` so it installs as an update.

- 2026-11-29 · **Price per kg and per portion.** Optional "weight of one item" (g) and "portions in one item" on the product (result screen and editor). The result shows "850 грн за кг · 85 грн за порцію" under the recommended and the current price; the customer card and the price list can show the price per item, per kg or per portion. The weight field hints the sum of the ingredients ("≈ 1 410 г") as a starting point, but never fills it in by itself — baking loses water, so only the maker's scale is trusted. Pure domain helpers `portionPrices`, `ingredientsWeightPerUnit` (tested).
- 2026-11-29 · **Paste a whole recipe.** The "add ingredient" field is now a textarea: several lines switch to a preview ("Розпізнано 3 складники", headings and "сіль — дрібка" are shown as skipped) and one "Add 3 ingredients" button. Bullets, numbering, "name — amount", "name: amount", Windows line breaks are handled by `splitRecipeLines`/`parseRecipeText` in the domain; library items and new names are created once even if repeated. Works in quick prices too (unpriced items join the end of the queue). No AI, works offline.
- 2026-11-29 · **Price-check reminders** via `@capacitor/local-notifications` (local, no server): a one-time Home card asks "remind every 2 weeks?" (only after the first tip is gone or with 2+ products, never two tips at once), then the Android 13+ permission; Settings → Reminders: off / every 2 weeks / monthly. One reminder at a time, planned from the **last price update** (people who keep prices current are not nagged), at 10:00, never sooner than tomorrow; it names the 3 most-used ingredients and opens "Update prices". The plugin's `SCHEDULE_EXACT_ALARM` permission is removed in our manifest (Play restricts exact alarms to alarm/calendar apps; the plugin falls back to inexact alarms). New white status-bar icon `ic_stat_assayla`. Privacy policy unchanged: nothing leaves the phone.
- 2026-11-29 · **30-day cost trend on Home**: "За 30 днів собівартість ваших виробів зросла в середньому на 7%. Найбільше: Медовик +12%" (shown only when the average moves ≥ 1%), computed from the ingredients' price history (`costTrend`, `ingredientAsOf`); labour is held constant on purpose so only price changes show. Free for everyone (it's the honest part of the product; price history charts stay Pro).

## 1.0.2 — Card photo framing, clearer ingredient field, voice input

Owner feedback (2026-11-29, photos from a phone): the customer-card photo was cropped; the label «Напишіть, як сказали б уголос» was unclear — rename it or add real voice input.

- 2026-11-30 · **Card photo framing**: "Fill the frame" (drag the photo with a finger right on the card preview, arrow keys too; zoom 100–300%; reset) or "Whole photo" (the full photo, centred, over a soft blurred copy of itself — nothing is cut off). Stored per product in `card.photo` (`fit`, `x`, `y`, `zoom`); a new photo starts centred. Pure helpers `dragFrame`/`nudgeFrame` (tested). Classic card photo band 190 → 215 px.
- 2026-11-30 · **Deviation from TZ §4**: photos are stored up to **1080 px** (was ≤ 400 px). The card is exported 1080 px wide, so 400 px photos looked soft — exactly what the owner saw. Cost: ~150–250 KB per photo in the database and backups.
- 2026-11-30 · Ingredient field label → «Складник і кількість» (6 languages).
- 2026-11-30 · **Voice input**: a microphone button next to the field (phone only). The app's own tiny plugin (`SpeechInputPlugin.java`, no third-party library) opens Android's standard speech recognition (`RecognizerIntent`) in the interface language and gets back text only — no audio recording and no RECORD_AUDIO permission; `<queries>` for the recognizer intent (Android 11+). Each dictation adds a line, so a recipe can be spoken item by item. Privacy policy updated.
- 2026-11-30 · **Number words** in the parser (`domain/number-words.ts`): "два яйця", "пів склянки", "півтори", "half a cup", "zwei Eier", "eine halbe Tasse", "dos huevos"… (0.5–12 in 6 languages), because speech recognition often writes small numbers as words.

## 1.0.3 — Reminder switch fix, Settings "Confirm", free photo moves + pinch zoom

Owner phone check of 1.0.2 (2026-11-30): voice input works; the reminder period in Settings didn't switch; the card photo moved only up and down and couldn't be pinch-zoomed.

- 2026-11-30 · **Reminder switch bug**: `reminders.ts` returned the Capacitor plugin straight from an async function. A plugin is a proxy that answers every property, so the promise called `LocalNotifications.then()` — rejected on Android — and the permission request never happened (reproduced on the emulator, logcat). Fix: the plugin is returned wrapped in an object; `reminders.native.test.ts` fakes the proxy (its `then` throws) and fails without the fix. Any error in the permission request now reads as a refusal (toast), never a silent no-op. Monthly reminder has its own "in a month" toast.
- 2026-11-30 · **Second reminder bug found on the emulator**: local-notifications 8.3 schedules _exact_ alarms by default (`isExactNotification: true`) and, lacking that permission (we removed `SCHEDULE_EXACT_ALARM` on purpose), opens Android's "Alarms & reminders" settings screen and never schedules. Now `isExactNotification: false`: one inexact reminder, no extra screen. Verified on the emulator: switch → permission dialog → allow → «Кожні 2 тижні» stays selected, alarm registered (`getPending`, `dumpsys alarm`).
- 2026-11-30 · **Settings → «Підтвердити»** at the end of the page. Settings still save on their own; the button commits the field being typed in, shows «Зміни збережено ✓» and goes back to Products. If a field is invalid, it focuses that field and says so instead.
- 2026-11-30 · **Photo placement reworked**: `x`/`y` are now where the photo's centre sits in the frame (was the CSS object-position, which can't move a portrait photo sideways in a wide frame at 100%). The photo is sized by `fit` (fill / whole), then moved and zoomed freely in both modes; a blurred copy always fills any uncovered part. One finger moves it in any direction; two fingers pinch/spread to zoom around the point between them (`pinchFrame`); slider 50–400%; arrows + `+`/`−` on a keyboard. Values are rounded only when saved, so slow moves aren't lost. Placements saved by 1.0.2 test builds may shift once (same fields, new meaning; no migration — it was never released).

## 1.0.4 — A new card photo is shown whole

Owner phone check of 1.0.3 (2026-11-30): reminders and photo gestures work, but a newly added photo still appeared cropped (a square cake photo in the wide 360×215 photo band, default "fill the frame").

- 2026-11-30 · Default photo placement is now **«Ціле фото»** (`fit: 'contain'`) — for a new photo and for products without a saved placement; «Ціле фото» is listed first. The stored photo was never cropped (longest side ≤ 1080 px); only the default display was.
- 2026-11-30 · **Edge colour fill**: when a photo's edges are one calm colour (a product on a white table or plain backdrop — the usual product shot), `edgeColor` (pure, tested) picks it up at upload and the card fills the space beside the whole photo with exactly that colour, so the photo blends in. Busy edges keep the soft blurred copy. Stored as optional `card.photo.bg` (`#rrggbb`).
- Placements saved before 1.0.4 stay as they were (the person's choice); tapping «Ціле фото» or adding the photo again gives the new look.

## 1.0.5 — Card price centred and never cut; "bold" photo off the name

Owner phone check of 1.0.4 (2026-11-30): photos work; on the card the price was cut at the bottom and not symmetric ("classic", "minimal"); in "bold" the round photo covered the product name.

- 2026-11-30 · **Price and brand are centred** in every style and never shrink.
- 2026-11-30 · **The card packs itself** (`useFitLevel` in `CardView`, levels in `cardSqueeze`): the card is a fixed 360×450 (exported 1080×1350), so after rendering it checks whether the content spills over the bottom and re-renders one level tighter: the photo gets smaller first (down to 55%), then the description and ingredients lose lines — whole lines ending with "…", never a half-cut line. The name, weight, price and brand are never cut. Re-measured after web fonts load. The exported image uses the same element, so it matches the preview.
- 2026-11-30 · **"Bold"**: the round photo (132 px) is centred above the name instead of overlapping it (it used a negative margin).
- More room under the brand line when the "made in Assayla" mark is shown, so they don't touch.
- Test: `tests/e2e/card-fit.spec.ts` — the owner's case (photo, description, ingredients, weight, long brand and contact, price 655,14 грн) in all three styles: price inside the card with ≥ 12 px below it, centred within 1 px, text not cut; photo not over the name.

## 1.0.6 — Home views, 12 folded sections, own tiles, quick search

Owner request (2026-11-30): (1) Home should show products as tiles, as a list and a few more ways, with zooming like folders; (2) more sections in "+ New product" with more dishes, folded until tapped, picture tiles; the person can add their own products to a section, rename built-in tiles and pick a picture from the app's drawings; (3) quick search with typing and voice.

- **Home views**: tiles in 3 sizes (small 3 per row, medium 2 — as before, large 1 per row with the full details), list (picture, name, cost; price and margin on the right) and table (name, cost, price, margin). Zoom −/+ buttons; two fingers pinch/spread on the tiles change the size one step per gesture. Saved in Settings (`homeView`, `homeTileSize`).
- **12 sections**, all folded: Holidays & seasonal, Cakes & desserts, Individual & mousse desserts, Baking, Frozen ready-to-cook, Hot dishes (was "Home kitchen"), Party food & catering, Salads & starters, Preserves & sauces, Healthy eating, Gift sets, Candles/soap/decor. **55 new templates** (78 in total), each ≤ 8 items, quantities as examples, no prices; Varenyky/Syrniki moved to Frozen, Granola to Healthy, Candies to Gifts.
- **57 new library ingredients** (172 in total) in `scripts/seed/ingredients.more.mjs` with names and parser synonyms in 6 languages; none needs a density: templates use the same kind of unit as the package (checked for every line).
- **14 new line drawings** (paska, pot, bowl, gift, canapé, dessert cup, gingerbread house, leaf, burger, chicken leg, croissant, tart, strawberry, platter) — 32 pictures in total, all choosable.
- **Own tiles** (`settings.pickerItems`): name, section, picture, colour and optionally "start from" one of the person's products (picking the tile copies it: ingredients, time, prices). **Tile edits** (`settings.pickerEdits`): another name/picture for a built-in tile, hide it, back to original. A product made from such a tile keeps the chosen picture (`recipe.look`). Kept in Settings, so they travel with backups.
- **Quick search** over all sections and own tiles, in any interface language, ignoring case/accents/apostrophes; a natural phrase ("торт наполеон") falls back to the best partial match; nothing found → "Create «…»" (an empty product with that name). **Voice search**: the same Android speech recognition as the ingredient field (text only).
- Accessibility: sections are buttons with `aria-expanded`; picture and colour choices are radio buttons with names; view switch uses `aria-pressed`; axe checks added for an open section, the own-tile sheet, list and table views.

## 1.0.7 — "Suggest ingredients" (offline) and a bigger library

Owner decision (2026-11-30): only step 1 of the "prices and ingredients from the internet" idea for now — offline suggestions with tick boxes and "Add selected"; no server, no AI, no online prices (steps 2–3 postponed). Also: fill the library as much as possible from internet data.

- **Suggest ingredients / packaging** (product editor, "Ingredients" and "Packaging" sections). Offline, from the 78 built-in products (`features/products/suggest.ts`): the product's own template (lines the person removed), products with a similar name in any of the 6 languages (weighted by how fully that name matches), products already sharing ingredients with it (Jaccard ≥ 0.2), and its section. Ingredients already in the product are never suggested; amounts come from the most similar product ("як у «Медовик»"); at most 12. Nothing is pre-ticked — the person decides; "Add selected" reuses their ingredient with the same library key or creates it from the library WITHOUT a price (`recipes.addLibraryLines`, one transaction). Nothing leaves the phone, so the privacy policy is unchanged.
- **Library 172 → 292 items** (`scripts/seed/ingredients.more2.mjs`): syrups and sweeteners, spreads and pastes, nuts, seeds and dried fruit, fruit and purées, dairy and fats, meat and seafood, vegetables and herbs, grains, flours and dough, spices and sauces, decor (glitter, wafer paper, toppers, dowels…), packaging, candle and soap extras — names and parser synonyms in 6 languages. Densities / piece weights from **USDA FoodData Central SR Legacy** (the public dataset already used for the seed) for 45 of them and for 9 items added in 1.0.6; items without a USDA value have none, so the app asks instead of guessing (TZ §5, §9). No prices.
- **Bundle**: the library is part of the initial JS — now 282.7 KB gzip of the 300 KB budget. The next library growth should load it lazily.

## 1.0.8 — Realistic wording, delete choice, own sections

Owner request (2026-12-01).

- **Wording that fits every ingredient** (water and oil are not in "packs"): "{{name}} — how much does it cost?", field labels "Amount" / "Price", hint "The price on the receipt", "Price for {{qty}} {{unit}}", shopping list counts "упаковка". "Minutes of work per batch" → "Minutes of work". All 6 languages.
- **"We're making: Pelmeni"** card (picture + name) at the top of quick prices and "Your time".
- **Delete a product — two choices**: "Only the product" (ingredient prices stay for other products — as before) or "Product and its ingredients" (`recipes.removeWithIngredients`: ingredients only this product uses are deleted with their prices, shared ones stay), so making it again starts from scratch with quick prices. Both with Undo.
- **"What do you make?" → "What are we working on?"** (6 languages).
- **Own sections** (`settings.pickerSections`, key `my:<id>`): name + picture + colour; own tiles can live in them. **Section order** (`pickerSectionOrder`) and **deleted built-in sections** (`pickerHiddenSections`, brought back in "Edit tiles"). Holding a section for **2 seconds** (or the "⋮" button — the accessible way) opens its menu: place in the list, up / down / to the top / to the bottom, rename (own), delete with all its tiles (confirmation; Undo; products already saved on Home are never touched).
- **"Skip — start with an empty product" removed**; the bottom button is now "New section". An empty product is still possible from search ("Create «…»").

## 1.0.9 — A product that starts empty asks for its ingredients first

Owner phone check of 1.0.8 (2026-12-01, video): an own tile made from an empty product ("Суп") jumped straight to "Your time" — quick prices had nothing to ask, so it skipped to time.

- **"What goes into «Суп»?"** step (`IngredientsStep`) before quick prices whenever a new product has no ingredient lines (own tile without "start from", "Create «…»" from search). Add by typing / voice / pasting a recipe (the usual sheet) or tick typical ones from suggestions; then "Next — prices" asks prices of the new ingredients one by one, and "Your time" comes last. "Add later — to the time" stays possible. Products from templates or copied from your product start with prices as before.
