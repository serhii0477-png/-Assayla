# Manual QA checklist — 3 phones (TZ M9)

Automated before every build (CI): unit tests (308, incl. TZ reference numbers and a 100-line
performance test), e2e on a phone viewport (first 3 minutes, editor, card, Pro, offline with the
internet blocked, WCAG 2.1 AA on 9 screens in light and dark, 200% font, touch targets ≥ 48 dp),
initial JS ≤ 300 KB, AAB ≤ 20 MB.

What only a real phone can show is below. **Owner:** run it on 3 phones (ideally one cheap/old
Android 8–10 with ~4 GB RAM, one mid-range, one recent Android 14–16), from the internal-testing
build. Mark ✅ / ❌ and write the bug next to it. A ❌ in a **[critical]** row blocks the release.

| Phone | Model | Android | RAM | Font size | Notes |
| ----- | ----- | ------- | --- | --------- | ----- |
| 1     |       |         |     |           |       |
| 2     |       |         |     |           |       |
| 3     |       |         |     |           |       |

## A. Install and start

| #   | Check                                                                                                                       | 1   | 2   | 3   |
| --- | --------------------------------------------------------------------------------------------------------------------------- | --- | --- | --- |
| A1  | **[critical]** Installs from the internal-testing link; icon is the price tag                                               |     |     |     |
| A2  | **[critical]** Cold start (app killed, tap the icon) → Welcome in **< 2 s** (stopwatch; the emulator is not representative) |     |     |     |
| A3  | Splash shows the tag on the peach background; no white flash                                                                |     |     |     |
| A4  | Themed icon on Android 13+ (Wallpaper & style → Themed icons) looks right                                                   |     |     |     |

## B. First 3 minutes **[critical]**

| #   | Check                                                                                              | 1   | 2   | 3   |
| --- | -------------------------------------------------------------------------------------------------- | --- | --- | --- |
| B1  | Welcome: language, currency, units detected; name field works                                      |     |     |     |
| B2  | "What do you make?" → a template → quick prices with the numeric keyboard; comma and dot both work |     |     |     |
| B3  | "+ Add ingredient" during quick prices adds a line; it is asked at the end                         |     |     |     |
| B4  | Your time → result in **≤ 3 min** from install (stopwatch)                                         |     |     |     |
| B5  | Save → Home greets by name; card shows price, heart margin, status                                 |     |     |     |
| B6  | Kill and reopen the app: everything is still there                                                 |     |     |     |

## C. Everyday features

| #   | Check                                                                                        | 1   | 2   | 3   |
| --- | -------------------------------------------------------------------------------------------- | --- | --- | --- |
| C1  | Editor: type "200 г цукру" (and in another language) → parsed correctly                      |     |     |     |
| C2  | Hidden costs, channel, what-if, make ×2 → shopping list copies                               |     |     |     |
| C3  | Ingredients: change flour price → impact sheet → apply new prices                            |     |     |     |
| C4  | **[critical]** Card → Share picture → send to Viber, Telegram and Instagram; opens correctly |     |     |     |
| C5  | Card PDF (Pro) opens in a PDF viewer; long names are not cut                                 |     |     |     |
| C6  | Backup → save to Drive/Files → delete app data → restore → all products back                 |     |     |     |
| C7  | Android Back button: closes sheets first, then goes back; on Home moves app to background    |     |     |     |

## D. Pro (licence tester account in Play Console)

| #   | Check                                                                    | 1   | 2   | 3   |
| --- | ------------------------------------------------------------------------ | --- | --- | --- |
| D1  | **[critical]** 4th product → paywall with real Play prices (no "DEMO")   |     |     |     |
| D2  | **[critical]** Buy yearly with trial (test card) → limits lifted at once |     |     |     |
| D3  | Restore purchases on a second phone with the same Google account         |     |     |     |
| D4  | Airplane mode for a day: Pro still active (offline cache 7 days)         |     |     |     |
| D5  | Cancel in Play → after expiry the app returns to Free; data stays        |     |     |     |

## E. Accessibility and looks

| #   | Check                                                                                                                                           | 1   | 2   | 3   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --- | --- | --- |
| E1  | **TalkBack**: go through the first-3-minutes flow by swiping only; every button and field is read with a clear name; statuses are read as words |     |     |     |
| E2  | Font size and display size at maximum: nothing is cut or overlaps; no sideways scrolling                                                        |     |     |     |
| E3  | Dark theme (system and in Settings → Appearance): all screens readable                                                                          |     |     |     |
| E4  | Status bar and gesture bar don't cover buttons (edge-to-edge)                                                                                   |     |     |     |
| E5  | Each of the 6 languages: Welcome, Home, Result look right (native speaker if possible)                                                          |     |     |     |

## F. Offline and robustness

| #   | Check                                                                                   | 1   | 2   | 3   |
| --- | --------------------------------------------------------------------------------------- | --- | --- | --- |
| F1  | **[critical]** Airplane mode: create a product, change prices, share a card — all works |     |     |     |
| F2  | Close the app in the middle of typing a price → reopen: no data lost, no crash          |     |     |     |
| F3  | Low storage / battery saver: no crash                                                   |     |     |     |

## Usability test (TZ M3)

3 home bakers/makers who never saw the app, on their own phones, no help. Measure time from
"Start" to the result. Target: **median ≤ 3 min**. Write the 3 times and what confused them in
`docs/TEST_PLAN.md` (M3 section).

| Person | Craft | Time to result | What confused them |
| ------ | ----- | -------------- | ------------------ |
| 1      |       |                |                    |
| 2      |       |                |                    |
| 3      |       |                |                    |
