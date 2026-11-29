# Assayla — Implementation Plan (M0–M9)

Status: **draft, waiting for owner's answers** (see "Open questions" at the end).
Source of truth for requirements: the owner's TZ (Ukrainian, kept locally as `TZ_Assayla.md`, not in the public repo). This plan follows it; deviations are proposals and are marked **[proposal]**.

---

## 1. Stack

| Layer                      | Choice                                                                                                                                | Notes                                                                                                                                                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime / tooling          | Node.js 26 LTS (installed: v26.13.1, npm 11.20.0), npm, Vite                                                                          | npm ships with Node — one less tool to install. CI uses the same major.                                                                                                                                                                                    |
| UI                         | React 19 + TypeScript (`strict`, `noUncheckedIndexedAccess`)                                                                          | TZ says "React 18+"; 19 is the current stable.                                                                                                                                                                                                             |
| Styling                    | Tailwind CSS v4 + CSS variables (design tokens), light/dark                                                                           | v4 `@theme` maps tokens straight to utilities, no JS config.                                                                                                                                                                                               |
| Routing                    | `wouter` (~2 KB) with hash/history adapter **[proposal]**                                                                             | Tiny; needed for Android back button + deep state. Alternative: hand-rolled router.                                                                                                                                                                        |
| State                      | Zustand (UI/session state only)                                                                                                       | Persistent data lives in Dexie, read via `useLiveQuery`.                                                                                                                                                                                                   |
| Data                       | Dexie 4 (IndexedDB), versioned migrations                                                                                             | Decimals stored as **strings**, parsed to `Decimal` in repositories.                                                                                                                                                                                       |
| Numbers                    | decimal.js (isolated clone: precision 20, `ROUND_HALF_UP`)                                                                            | Clone avoids global config leaks.                                                                                                                                                                                                                          |
| Validation                 | zod (`zod/mini` for bundle size)                                                                                                      | Backup import + settings.                                                                                                                                                                                                                                  |
| i18n                       | i18next + react-i18next, en/uk                                                                                                        | **[proposal]** Use i18next's built-in plural rules (CLDR via `Intl.PluralRules`: uk one/few/many/other) instead of the `i18next-icu` plugin — same correctness for plurals, ~15 KB less, simpler JSON. Full ICU MessageFormat only if a real need appears. |
| Icons                      | `lucide-react` (tree-shaken)                                                                                                          | One icon library, as required.                                                                                                                                                                                                                             |
| Charts (Pro price history) | Hand-made SVG sparkline/line chart **[proposal]**                                                                                     | One small chart type doesn't justify a chart library.                                                                                                                                                                                                      |
| Card export                | `html-to-image` (PNG) + `jsPDF` (PDF), both lazy-loaded                                                                               | Keeps initial bundle small.                                                                                                                                                                                                                                |
| Android                    | Capacitor (latest stable at M8) + Share, Filesystem, Haptics, App, StatusBar, SplashScreen, Device                                    |                                                                                                                                                                                                                                                            |
| Billing                    | `BillingService` interface → `MockBilling` + RevenueCat (`@revenuecat/purchases-capacitor`)                                           | Prices only from store offers.                                                                                                                                                                                                                             |
| Analytics                  | `Analytics` interface → `NoopAnalytics` (web/dev) + Firebase Analytics/Crashlytics via Capacitor plugin (Android only) **[proposal]** | No Firebase JS on web: keeps web bundle clean and private. EU consent gate before enabling.                                                                                                                                                                |
| Web offline                | `vite-plugin-pwa` (service worker, precache) **[proposal]**                                                                           | Needed so the web version also meets "works offline". Only if the web version is deployed (Q4).                                                                                                                                                            |
| Tests                      | Vitest (+ `@vitest/coverage-v8`), Testing Library, Playwright                                                                         | `domain` coverage ≥ 90% enforced in config.                                                                                                                                                                                                                |
| Quality                    | ESLint (flat config, typescript-eslint, react-hooks, import boundaries), Prettier, `tsc --noEmit`, i18n key-parity script             | Lint rule forbids `domain` importing React/Dexie/DOM.                                                                                                                                                                                                      |
| CI                         | GitHub Actions: install → typecheck → lint → i18n check → test+coverage → build → bundle-size check                                   | Playwright job from M3.                                                                                                                                                                                                                                    |

## 2. Architecture

```
src/
  domain/      pure TS: types, units, calc, impact, parser, rounding, status   (no React, no IO)
  data/        Dexie db, repositories, migrations, seed (ingredients.json, templates)
  features/    onboarding, products, pantry, share, paywall, settings
  ui/          design system: Button, Field, NumberField, BottomSheet, Card, Chip, Accordion, BigNumber
  i18n/        en.json, uk.json, setup
  services/    billing, analytics, share, backup, haptics, platform
  config.ts    app name, applicationId, Free limits, feature flags (pro_lifetime), keys from env
tests/         e2e (Playwright), fixtures
docs/          PLAN, DECISIONS, DESIGN, TEST_PLAN, STORE_LISTING, PRIVACY_POLICY, RELEASE
```

Key rules (from TZ §3): UI never calculates; all money/quantities are `Decimal`; every UI string goes through i18n; every dependency gets a line in `DECISIONS.md`.

Calculation results are never stored. `domain/calc` exposes one entry point, e.g. `computeRecipe(recipe, ctx) → Result | Incomplete | Error`, where `ctx` carries ingredients, sub-recipes, settings, channel. Errors are typed codes (`needs_density`, `needs_piece_weight`, `invalid_yield`, `margin_plus_fee_too_high`, `cycle`) mapped to human text in i18n.

## 3. Milestones

Each milestone: own branch `m<N>-<name>` → green tests/lint/build → `docs/TEST_PLAN.md` "how to verify" → short report to the owner → merge to `main` after acceptance.

### M0 — Skeleton

- Vite + React + TS strict + Tailwind v4, ESLint/Prettier, Vitest, GitHub Actions CI.
- i18n skeleton (en/uk) with live switcher; device-language detection; i18n parity script.
- Design tokens (light/dark), base UI primitives, `config.ts`.
- `docs/DESIGN.md` with **2–3 accent color options + icon concepts** for owner approval; `docs/DECISIONS.md`.
- **Accept:** `build`, `lint`, `test` green in CI; empty app runs with en/uk switch; design approved by owner.

### M1 — Engine (`domain`)

- Units & conversions (cupMl from settings, density, piece weight; typed errors, no guessing).
- Line / batch / unit cost, recommended price, profit/margin/real hourly pay, tax, round-up modes (`0.5`, `1`, `.99`), markup, status.
- Sub-recipes with cycle detection; zero-qty lines ignored; `incomplete` with list of missing prices.
- `computeImpact(old, new, recipes)`.
- Text parser (en/uk, decimals with comma, `½`, `1/2`, `1 1/2`, unit synonyms, name normalization) — ≥ 30 test lines.
- Currency-aware output rounding via `Intl` fraction digits (JPY = 0).
- **Accept:** every row of the reference table (TZ §5) as a test, to the cent; ≥ 30 parser cases; `domain` coverage ≥ 90%; lint rule: no `number` for money (type-level: branded `Money`/`Qty` = `Decimal`).

### M2 — Data

- Dexie schema v1, repositories (Decimal ↔ string), migration framework with pre-migration snapshot.
- Seed: ~100-ingredient library (en/uk names, parser synonyms, density/piece weight with sources), 10 templates without prices.
- Settings record, channels presets.
- JSON backup export/import with zod validation and explicit confirmation before replacing.
- **Accept:** data survives reload; corrupted import file shows a friendly error and changes nothing; migration test.

### M3 — First 3 minutes

- Welcome (auto locale/currency/unit system, one-line confirmation) → "What do you make?" → quick price entry (≤ 8 items, numeric keyboard, Next) → "Your time" → Result ("wow" screen with three big numbers + verdict) → Save → Home hint.
- `first_result_seen` timing (to Noop analytics for now).
- **Accept:** Playwright passes the path to Result; owner-run test with 3 people, median ≤ 3 min, recorded in `TEST_PLAN.md`.

### M4 — Product editor

- Product details with pinned three-number block, current price field, target margin slider.
- Accordions: Ingredients (text entry sheet), Packaging, Labor & time, Costs + "What did you forget?" checklist, Sales channel, "What if?" (3 sliders).
- Scale ×N + shopping list (copy/share), duplicate, delete with 5 s undo, autosave.
- **Accept:** features 1, 3, 4, 5, 6 from TZ §7; UI numbers equal engine output (component tests).

### M5 — Ingredients & impact

- Ingredients list (search, price per kg/l/pcs, date, "not updated for a while" sort), sequential price-update mode, price history.
- "Price change impact" sheet with per-product "Update price"; "prices changed" badge on product cards.
- **Accept:** feature 2; test: changing flour price changes margin of three products.

### M6 — Customer card

- 3 templates, "what to show" toggles, brand (name, logo, contact), preview, PNG/PDF export, Android Share, small app mark in Free.
- **Accept:** file opens on a phone; long names wrap (no truncation); en and uk both look clean.

### M7 — Pro

- `BillingService` (Mock + RevenueCat), entitlement `pro`, products `pro_monthly`/`pro_yearly`/`pro_lifetime` (flag).
- Free limits (3 products, 1 channel, no sub-recipes/comparison/history/PDF/no-watermark), paywall triggers 1–4, never before first result; restore purchases; 7-day offline cache; hidden debug toggle in Mock.
- Channel comparison table (feature 9).
- **Accept:** in Mock, limits & triggers work; "purchase" lifts limits; offline cache 7 days (test with mocked clock).

### M8 — Android

- Capacitor project, adaptive icon, splash, minimal permissions, versioning (`versionCode` from one place), release signing config reading keystore from env/local file (never in repo), AAB build, Android back button handling, status bar, Haptics.
- Current Google Play `targetSdk` requirement taken from official docs at build time → `DECISIONS.md`.
- `docs/RELEASE.md` (closed-test plan: 12 testers × 14 days if applicable).
- **Accept:** AAB installs from internal testing; all scenarios work on a real device; AAB ≤ 20 MB.

### M9 — Quality & release

- Full e2e suite, manual checklist on 3 devices, TalkBack pass, font scale 200%, contrast AA, performance (cold start < 2 s, 100-line recompute < 16 ms benchmark), bundle ≤ 300 KB gzip check in CI.
- `docs/STORE_LISTING.md` (en/uk), `docs/PRIVACY_POLICY.md` (en/uk), Data safety draft, screenshot scenario with demo data.
- **Accept:** checklist passed, no critical bugs, docs ready.

## 4. Risks

| Risk                                                                                | Impact                           | Mitigation                                                                                                |
| ----------------------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ~~Node.js is not installed~~ — resolved 2026-11-29                                  | —                                | Node 26.13.1 LTS installed via winget.                                                                    |
| JDK 17 installed; recent Capacitor/AGP versions likely require JDK 21               | Blocks M8 build                  | Check official Capacitor requirements at M8; install JDK 21 if needed. Android SDK 36 is already present. |
| No GitHub remote / `gh` CLI                                                         | "Green in CI" can't be proven    | Q2: create a repo, or run the same CI script locally until then.                                          |
| Decimal precision vs. reference table "to the cent"                                 | Trust in numbers                 | Reference table = mandatory tests in M1; single rounding point at output.                                 |
| Parser ambiguity (uk inflections: «борошна», «цукру», «яйця»)                       | Wrong matches                    | Synonym lists in seed + simple stemming; unknown → offer to create, never guess silently.                 |
| Density values without verifiable sources                                           | TZ forbids invented values       | Only include values with a cited source in `DECISIONS.md`; others left empty → engine asks the user.      |
| Initial bundle ≤ 300 KB gzip                                                        | NFR                              | Lazy-load export/PDF/charts/paywall; CI size check from M0.                                               |
| PNG export fidelity in Android WebView (fonts, images)                              | Feature 7                        | Self-hosted fonts embedded as data URLs; test on real device in M6, not only browser.                     |
| RevenueCat / Play Billing need real accounts & a published (internal) build to test | M7 can't be fully verified early | Build against Mock first; real purchase test in M8 internal testing.                                      |
| Play closed-test requirement (12 testers × 14 days)                                 | Release date                     | Start internal/closed test right after M8; owner gathers testers early.                                   |
| Trademark / applicationId not yet approved                                          | Irreversible after publish       | `applicationId` only in `config.ts` + Capacitor config; confirm before first upload to Play.              |
| 3-person usability test (M3) depends on the owner                                   | M3 acceptance                    | Prepare a script + timing in `TEST_PLAN.md`; owner runs it.                                               |

## 5. Default decisions (will be recorded in `DECISIONS.md` unless the owner objects)

- Parser keeps the unit as typed (`1,5 кг` → 1.5 kg); the TZ example "1500 g" is checked as an equivalent mass. Reason: the user sees exactly what they typed.
- Free "1 channel" = one sales channel per product (any of the three presets); comparison table is Pro.
- Templates do not use sub-recipes (they are Pro), so Free users get full templates.
- Hidden time default 15% applies to new products; the reference test explicitly sets 0%.
- Rounding `.99` = smallest `X.99` ≥ price (round up rule preserved).
- Currency change never converts amounts; a warning is shown.
- Numbers stored in IndexedDB as decimal strings.
- `applicationId` = `com.assayla.app` (placeholder until owner confirms).

## 6. Open questions

| #   | Question                      | Answer (2026-11-29)                                         |
| --- | ----------------------------- | ----------------------------------------------------------- |
| 1   | Install Node.js?              | Yes — Node 26.13.1 LTS installed.                           |
| 2   | GitHub for CI                 | `https://github.com/serhii0477-png/-Assayla` (public).      |
| 3   | External accounts             | Not answered → default: stubs until M7–M8.                  |
| 4   | Public web version / PWA      | Not answered → decide before M9; no PWA work until then.    |
| 5   | Who merges milestone branches | Not answered → default: merge to `main` after owner's "ok". |
