# Assayla — Design System (approved by owner 2026-11-29)

Mood: **warm, clean, trustworthy — a well-equipped kitchen, not a spreadsheet.**
Live preview: `npm run dev` → "Design preview" card (switch theme, language).

## 1. Colour

Rules: one accent colour; **red, amber and green are reserved for margin statuses** and never used for anything else.

### Accent — **Plum** (approved)

Options B and C were the alternatives considered; only Plum exists in code.

| Option                | Light (on white text) | Dark theme | Character                                         | Contrast of white text on light accent |
| --------------------- | --------------------- | ---------- | ------------------------------------------------- | -------------------------------------- |
| **A. Plum** (default) | `#7B3F8F`             | `#C9A0DC`  | warm, premium, far from every status colour       | 7.1 : 1                                |
| B. Blueberry          | `#4B55C8`             | `#A7AEF5`  | calm, "trust/finance", slightly cooler            | 6.1 : 1                                |
| C. Cocoa              | `#7A4A2E`             | `#D2A585`  | most "kitchen", but closest to amber/red statuses | 7.3 : 1                                |

Recommendation: **A. Plum** — warmest option that never gets confused with a status chip, works in both themes.

### Neutrals (warm)

| Token          | Light     | Dark      | Use                              |
| -------------- | --------- | --------- | -------------------------------- |
| `--bg`         | `#FBF8F4` | `#171411` | screen background (cream)        |
| `--surface`    | `#FFFFFF` | `#221E1A` | cards, sheets                    |
| `--surface-2`  | `#F4EFE8` | `#2C2722` | result block, segmented controls |
| `--text`       | `#2B2520` | `#F3EEE8` | main text                        |
| `--text-muted` | `#6B625A` | `#B5AAA0` | hints, labels (≥ 4.5 : 1 on bg)  |
| `--border`     | `#E7E0D8` | `#3A332D` | hairlines                        |

### Status colours (reserved)

| Status              | Word (uk / en)            | Icon           | Light fg / bg         | Dark fg / bg          |
| ------------------- | ------------------------- | -------------- | --------------------- | --------------------- |
| margin < 0          | «У мінусі» / Losing money | trending-down  | `#B3261E` / `#FDE7E5` | `#FFB4AB` / `#42201D` |
| 0 ≤ margin < target | «Обережно» / Careful      | triangle-alert | `#8A5A00` / `#FFF1D6` | `#F5C46B` / `#3A2E14` |
| margin ≥ target     | «Добре» / Good            | circle-check   | `#1E6B3A` / `#E3F3E8` | `#7FD69B` / `#1D3325` |

Status is always **word + icon + colour** (accessibility: never colour alone).

## 2. Typography

- System font stack (Roboto on Android, Segoe UI / SF on desktop) — zero download, Cyrillic everywhere, supports tabular figures.
- Base 16 sp; sizes in `rem` so the system font scale (up to 200%) applies.
- Result numbers: 44 sp bold, `font-variant-numeric: tabular-nums` (digits don't jump while values change).
- Headings: 24 sp bold (screen title), 18 sp bold (section).
- Hints under fields: 14 sp muted — one sentence explaining the term (TZ principle 4).

## 3. Shape & spacing

- Corner radius 16 dp (`rounded-card`), chips fully rounded.
- 4 dp grid (Tailwind spacing scale = 4 px steps); screen gutter 16 dp.
- Touch targets ≥ 48 dp (`min-h-12`).
- Light elevation only (hairline borders, minimal shadow on the selected segment).

## 4. Components (M0 set, grows per milestone)

| Component          | Notes                                                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `Button`           | primary (accent fill) / secondary (accent-soft) / ghost; **one primary per screen**                              |
| `SegmentedControl` | native radio group — works with TalkBack and keyboard                                                            |
| `Card`             | surface + border + 16 dp radius                                                                                  |
| `BigNumber`        | label, value (pre-formatted by domain), one-sentence hint                                                        |
| `StatusChip`       | word + icon + status colour                                                                                      |
| later              | `NumberField` (`inputmode=decimal`, comma/dot), `BottomSheet`, `Accordion`, `Slider`, `Toast` with Undo, tab bar |

Icons: **lucide** only (one library, tree-shaken).

## 5. Result screen (the "wow" screen, M3)

```
┌─────────────────────────────┐
│ Chocolate cake              │
│                             │
│ Cost per item               │
│ 31.88 $                     │  ← 44 sp, tabular
│ Recommended price           │
│ 45.54 $                     │
│ Your real hourly pay        │
│ 13.75 $ / h   [▼ Losing money]│ ← status chip
│                             │
│ Your current price [ 30 ]   │  ← numeric field
│ "At 30 you're working at a  │  ← verdict sentence
│  loss."                     │
│                             │
│ [      Save product       ] │  ← the only primary button
└─────────────────────────────┘
```

- Number change animation ≤ 600 ms, disabled under `prefers-reduced-motion`.
- Each number has a one-line explanation (tap "?" or inline hint).
- If H < desired rate: extra line "Your hour costs more than you earn".

## 6. App icon (owner decision)

Concepts (simple own mark, no borrowed brand elements; adaptive icon = foreground glyph on accent background):

1. **Coin + balance beam** (placeholder in `public/icon.svg`) — "assay / weigh the value".
2. **Measuring spoon with a price notch** — kitchen-first.
3. **Letter "A" formed by a balance scale** — brand-first, scales well to 48 px.

Recommendation: 1 — reads at small sizes, matches the name (assay = test of value).

## 7. Approval checklist

- [x] Accent: **A. Plum**
- [x] Icon concept: **1. Coin + balance beam** (final adaptive icon drawn in M8)
- [x] Neutrals & status colours OK
