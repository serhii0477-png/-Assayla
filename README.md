# Assayla — Price it right

Assayla shows home makers (bakers first, then candle, soap and handmade makers) the real cost of an item, a price that doesn't lose money, and what their hour of work really earns — in about 3 minutes, offline, without an account.

Web-first (React + TypeScript + Vite), packaged for Android with Capacitor. All business logic lives in a pure TypeScript `src/domain` module.

## Quick start

Requires Node.js 26 LTS (see `.nvmrc`).

```bash
npm install
npm run dev       # http://localhost:5173
npm run verify    # everything CI checks
```

## Project layout

```
src/
  domain/     pure TS: units, calculation, parser (no React, no IO)
  data/       Dexie DB, repositories, migrations, seed
  features/   onboarding, products, pantry, share, paywall, settings
  ui/         design system components
  i18n/       en.json, uk.json
  services/   billing, analytics, share, backup
  config.ts   app name, applicationId, Free limits, flags
docs/         PLAN, DECISIONS, DESIGN, TEST_PLAN, …
```

## Docs

- [Implementation plan](docs/PLAN.md)
- [Decisions log](docs/DECISIONS.md)
- [Design system](docs/DESIGN.md)
- [Test plan / how to verify](docs/TEST_PLAN.md)

## Rules

- Money and quantities are always `Decimal`, never `number`.
- UI never calculates — it calls `domain` and shows the result.
- Every UI string goes through i18n (en + uk keys must match; checked in CI).
- No secrets, keystores or `google-services.json` in the repository.
