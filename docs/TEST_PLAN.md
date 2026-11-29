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
