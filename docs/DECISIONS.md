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
