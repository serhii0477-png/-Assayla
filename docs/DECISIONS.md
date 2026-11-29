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
