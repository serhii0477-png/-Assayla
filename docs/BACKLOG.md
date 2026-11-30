# Backlog — future tasks

Tasks agreed with the owner but not scheduled yet. Each has the reason, what "done" looks like and the open decisions. Newest first.

---

## B2. Local supermarket prices for ingredients (replaces steps 2–3 of 2026-11-30)

**Owner idea (2026-11-30):** no AI on the phone and no paid AI. The app finds out where the person is (city / region), and on request looks up current prices of the person's ingredients in nearby supermarkets — in a big city within ~10 km, in a small town within ~100 km (Ukraine first: Silpo, ATB, Fora…). The lookup runs in the background; the screen shows a progress indicator, per ingredient or with one "Update all prices" button. The person decides what to accept.

### Verdict

Possible, but **not through Google Search**. The right way is to read the supermarkets' own online catalogues (with their permission where possible) and official statistics, keep the location on the phone, and only ever _suggest_ prices.

Why not Google Search:

- Google's terms forbid automated reading of its search result pages, and the pages change constantly — the app would break and could be blocked.
- Google's official search API is paid per request, limited, and returns web pages, not prices; the price would still have to be read from the shop's page.
- Search results do not tell which branch or city a price is for.

Why not the supermarkets' mobile apps: their internal APIs are private, need their login, change without notice, and using them is against their terms.

### What does work

| Source                                                                      | What it gives                                            | Cost                           | Risk                                                                                       |
| --------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------ |
| Supermarket web catalogues (silpo.ua, atbmarket.com, fora.ua…)              | Price, pack size, sometimes per city / store; promo flag | Free                           | Terms of use, page changes, rate limits — **ask each chain for permission or a data feed** |
| Price aggregators / delivery services that already collect these catalogues | Many chains in one feed                                  | Usually a partnership or a fee | Business agreement needed                                                                  |
| State Statistics Service of Ukraine (average consumer prices, monthly)      | Country / region average for basic foods                 | Free, open data                | Monthly, few items — a fallback "typical price"                                            |

### How it would work

1. **Where am I** — on request only. Approximate location (Android "approximate", not GPS-precise) → nearest city from a small offline list of towns with population (GeoNames, CC BY). Big city (≥ ~300 k) → radius 10 km; otherwise 100 km. The person can also pick the city by hand (no location permission at all). Only the **city / region name** ever leaves the phone, never coordinates.
2. **What to look up** — each ingredient has its library key (`seedKey`), so the app knows "Борошно пшеничне, 1 кг" regardless of how the person renamed it. Each library item gets search words per country ("борошно пшеничне вищий ґатунок") and the unit to compare by (per kg / per litre / per piece). Ingredients without a library key are searched by their name.
3. **Look up** — one provider module per source (Silpo, ATB, Fora, statistics…), all with the same interface: `search(query, city) → [{ shop, title, price, packQty, packUnit, url, date }]`. Results are converted to the ingredient's pack (e.g. 1 kg), outliers dropped (wrong product, multipacks), and the app shows the **median and the range**: "≈ 42 грн/кг (38–49), 3 магазини, сьогодні".
4. **Background + progress** — "Update all prices" runs while the app is open with a progress bar ("Шукаємо ціни: 12 з 30", cancel button); a long update may continue in the background (Android WorkManager) and end with a notification "Ціни знайдено для 27 з 30 — перегляньте". Never more than a few requests per second per shop.
5. **The person decides** — a review list with tick boxes: old price → suggested price, shop(s), date, link. "Accept selected" goes through the existing price update (price history, impact on products). Prices the person typed from a receipt are never overwritten silently.
6. **Offline-first stays** — without internet the button says so; everything else works as now.

### Where the lookups run — decision for the owner

- **A. On the phone** (no server): the app itself reads the shop catalogues. Free; each phone makes its own requests. Breaks when a shop changes its site → a fix needs an app update. Shops see many app requests (more likely to be blocked).
- **B. Small server (recommended once there are users):** collects prices once a day per city into a cache; phones ask "prices for these 30 items in Kyiv". Fast, fewer requests to shops, a broken parser is fixed on the server without an app update. Cost: a few dollars a month; needs maintenance.

Start with A for one chain and one city as a test, move to B when it works.

### Things that must change outside the code

- Privacy policy and Google Play Data safety: approximate location (optional, on request), network requests to shops / our server, what is sent (city, ingredient names — no personal data).
- Permissions: `ACCESS_COARSE_LOCATION` (only when the person taps "use my location"), internet (already present).
- Written permission or terms review for each chain; source and date shown next to every price.
- Clear wording: "approximate price, may differ in your shop".

### Open decisions

1. Phone-only (A) or server (B), and the monthly budget for B.
2. First chains and cities (suggestion: ATB + Silpo, Kyiv), and who contacts the chains.
3. Free or Pro feature.
4. Other countries later — each needs its own sources.

### Rough size

Location + city list + review screen: ~1 week. One shop provider with tests: ~3–5 days each, plus maintenance. Server (B): ~1–2 weeks.

---

## B1. Load the ingredient library and templates lazily (when the size budget is needed)

**Why:** the initial JavaScript is 282.7 KB gzip of the 300 KB budget (`npm run size:check`, from TZ "cold start < 2 s"). Most of it is the ingredient library (292 items × 6 languages) and the 78 templates, which the first screen does not need. The owner reports the app opens fast on the phone, so this is not urgent — do it **before the next big growth of the library or templates**.

**What to do:**

1. Move `src/data/seed/ingredients.json` and `templates.json` behind a dynamic `import()`; start loading right after the first screen is shown (idle time), and await it where needed ("What do you make?", add ingredient, suggestions, quick prices). Show a short skeleton if someone gets there first.
2. Make `libraryItem`, `searchLibrary`, `buildLexicon`, `getTemplate`, `TEMPLATES` work from a loaded cache (`await loadLibrary()` once; sync access after that), and keep tests deterministic (preload in test setup).
3. Optional: split names by language and load only the interface language (+ English for search) — another ~40 % off the library size.
4. Keep `TEMPLATE_GROUPS` (keys only) in the main bundle so the section list renders at once.

**Done when:** initial JS ≤ ~230 KB gzip, all tests green, first screen unchanged, cold start measured on a real phone (QA_CHECKLIST) not slower, library screens work offline exactly as before.
