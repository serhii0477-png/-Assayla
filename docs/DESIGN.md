# Assayla — Design System "Pastel" (variant 3, approved by owner 2026-11-29)

Mood: **soft, friendly, handmade — a cosy kitchen/studio, not a spreadsheet.** Pastel product
cards with line illustrations, a greeting by name, rounded type, deep-plum text.
Reference mockups: owner's local folder `вигляд додатка/3 варіант` (not in the repo).
Replaces the M0 "Plum on cream" system (and the coin + balance-beam icon).

## 1. Colour

Rules: **red, amber and green are reserved for margin statuses**; pastel tones never carry
meaning (they only tell products apart). All values are CSS variables in `src/index.css`;
light/dark switch via `data-theme` (Settings → Appearance) or the system setting.

### Neutrals and actions

| Token                    | Light             | Dark                  | Use                                            |
| ------------------------ | ----------------- | --------------------- | ---------------------------------------------- |
| `--bg`                   | `#FCEFE7`         | `#1D1419`             | screen background (peach cream / plum black)   |
| `--surface`              | `#FFF9F5`         | `#281D23`             | cards, sheets, inputs                          |
| `--surface-2`            | `#F8E4D9`         | `#33262D`             | segmented controls, empty bar track            |
| `--text`                 | `#3F1F37`         | `#F8EBF1`             | main text, illustrations (deep plum)           |
| `--text-muted`           | `#765A6C`         | `#C6AFBD`             | hints, labels                                  |
| `--border`               | `#EDD5C9`         | `#46353E`             | hairlines, input borders                       |
| `--primary` / on-primary | `#4A2342` / white | `#FFC9B0` / `#2B1424` | the one primary pill button per screen         |
| `--accent`               | `#7B3F8F`         | `#F4B9D6`             | links, selection, focus ring, small highlights |
| `--accent-soft`          | `#F4E2EC`         | `#3D2A35`             | secondary buttons                              |
| `--sparkle`              | `#EE9F7C`         | `#FFC9B0`             | wordmark sparkles (decorative)                 |

### Pastel tones (product cards, result tiles, breakdown bar)

| Tone       | Light     | Dark      | Default use                                                          |
| ---------- | --------- | --------- | -------------------------------------------------------------------- |
| `peach`    | `#FFD8C4` | `#4B2F28` | cakes, the big "Recommended price" card, active tab, Appearance card |
| `lavender` | `#E4DDF6` | `#352F4C` | candles, "hourly pay" tile                                           |
| `mint`     | `#D5ECDC` | `#243C2F` | soap, "cost per item" tile                                           |
| `butter`   | `#F9EECB` | `#3E3624` | cookies, cheesecake, other products                                  |
| `rose`     | `#F9D9E2` | `#48283A` | cupcakes, chocolates                                                 |
| `sky`      | `#D7E9F4` | `#233846` | diffusers                                                            |

Product → picture + tone: `src/ui/look.ts` (`productLook`: by template, else by kind).

### Status colours (reserved, unchanged)

| Status              | Word (uk / en)            | Icon           | Light fg / bg         | Dark fg / bg          |
| ------------------- | ------------------------- | -------------- | --------------------- | --------------------- |
| margin < 0          | «У мінусі» / Losing money | trending-down  | `#B3261E` / `#FDE7E5` | `#FFB4AB` / `#42201D` |
| 0 ≤ margin < target | «Обережно» / Careful      | triangle-alert | `#8A5A00` / `#FFF1D6` | `#F5C46B` / `#3A2E14` |
| margin ≥ target     | «Добре» / Good            | circle-check   | `#1E6B3A` / `#E3F3E8` | `#7FD69B` / `#1D3325` |

Status is always **word + icon + colour**. The margin heart on product cards takes the status
colour, but the status word chip is shown next to it whenever there is a current price.

### Contrast (WCAG 2.1, checked 2026-11-29)

Text on bg 12.7 : 1 · muted on bg 5.4 · accent on bg 6.3 · white on primary 13.0 · text on
peach/lavender/mint 10.9–11.5 · dark theme: text 15.6, muted 8.8, text on dark pastels ≥ 10.3,
primary text 11.6. Status colours on the new bg: 5.3–5.8. All ≥ 4.5 : 1.

## 2. Typography

- **Nunito** (variable, OFL) — rounded, friendly; self-hosted via `@fontsource-variable/nunito`
  (works offline; Latin, Latin Extended for pl/de/es, Cyrillic for uk/ru; only the subsets a
  screen needs are loaded thanks to `unicode-range`). Fallback: system UI font.
- Base 16 sp; sizes in `rem` so the system font scale (up to 200%) applies.
- Result numbers: 44 sp black weight, tabular figures.
- Screen titles 28 sp extra-bold; greeting on Home 32 sp black; sections 18 sp extra-bold.

## 3. Shape, depth, spacing

- Cards: radius 20 dp, **no borders**, soft plum-tinted shadow (`shadow-card`).
- Buttons and segmented controls: **pill shape** (fully rounded).
- 4 dp grid, 16 dp screen gutter, touch targets ≥ 48 dp.

## 4. Illustrations and brand

- Line illustrations (`src/ui/illustrations.tsx`): cake, slice, cupcake, cookie, gingerbread,
  bonbon, candle, soap, diffuser, jar — one 2 px stroke in `currentColor` on a 64 grid, so they
  follow the theme. Decorative (`aria-hidden`).
- Wordmark: "Assayla" in Nunito Black with two sparkles and a small swash (Home header).
- UI icons: lucide (tab bar, actions).

## 5. Key screens

- **Home:** wordmark, «Привіт, {name}!» (name optional: Welcome or Settings), product count,
  2-column pastel cards: illustration, name, price, margin heart, cost line, status chip,
  "prices changed" pill; one primary pill "+ New product".
- **Result:** product illustration over a big peach card "Recommended price", the "Where the money
  goes" bar (ingredients / packaging / your time / other, with a word legend and percentages), then
  mint "Cost per item" and lavender "Hourly pay" tiles (full width, so numbers keep 44 sp), the
  current-price field and the verdict.
- **Template picker:** pastel cards with illustrations.
- **Settings:** first card "Appearance" (peach): theme System / Light / Dark with icons, your name.
- **Customer card:** classic = peach cream + plum, bold = deep plum + peach price; Nunito.

## 6. App icon (variant 3)

Peach price tag with a plum outline, a plum heart, a string loop and mint/lavender sparkles on a
peach-cream background (`#FCEFE7`).

- Android adaptive icon: `res/drawable/ic_launcher_mark.xml` (foreground, inside the 66 dp safe
  zone) + `@color/ic_launcher_background`; themed icon (Android 13+):
  `res/drawable/ic_launcher_monochrome.xml` (outline only).
- Legacy PNGs (Android 7): `npm run android:icons` renders them from `public/icon.svg`.
- Favicon / web: `public/icon.svg`. Splash: the same mark on the app background.

## 7. Approval checklist

- [x] Variant 3 "Pastel" (owner, 2026-11-29): pastel product cards with illustrations, greeting by name
- [x] Icon: price tag with heart from variant 3
- [x] Light and dark theme switch in Settings
- [x] Languages: en, uk, ru, pl, de, es
