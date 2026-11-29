# Release guide (Android / Google Play)

Status: **M9 — release candidate 1.0.0 (versionCode 10000).** Store texts, privacy policy, Data safety draft and screenshots are ready; upload key, Play Console and RevenueCat setup are owner actions (marked **Owner**).

## 1. Requirements (checked 2026-11-29 against official docs)

| What                   | Version                                                                             | Source                                                                                                     |
| ---------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Google Play target API | **targetSdk 36 (Android 16)** — required for new apps and updates since 31 Aug 2026 | https://developer.android.com/google/play/requirements/target-sdk                                          |
| Capacitor              | 8 — minSdk 24, compileSdk 36, targetSdk 36, AGP 8.13, Gradle 8.14.3, Node ≥ 22      | https://capacitorjs.com/docs/updating/8-0 , https://capacitorjs.com/docs/getting-started/environment-setup |
| JDK                    | **21** (Capacitor 8 plugins compile with a Java 21 toolchain; JDK 17 fails)         | build log, M8                                                                                              |
| Node                   | 26 LTS (`.nvmrc`)                                                                   |                                                                                                            |
| Android SDK            | platform 36, build-tools 36                                                         |                                                                                                            |

## 2. Build

```powershell
npm run android:apk    # debug APK → android/app/build/outputs/apk/debug/app-debug.apk
npm run android:aab    # release AAB → android/app/build/outputs/bundle/release/app-release.aab (+ size check ≤ 20 MB)
```

Set `JAVA_HOME` to JDK 21 and `ANDROID_HOME` to the SDK if they are not set globally. CI (`.github/workflows/ci.yml`, job `android`) builds both on every push and keeps the debug APK as an artifact for 14 days.

- **applicationId**: only in `src/app-id.ts` (`com.assayla.app`). Gradle reads it from the generated `capacitor.config.json`. **Owner: confirm before the first upload — it can never change afterwards.**
- **Version**: `package.json` `version` → `versionName`; `versionCode = MAJOR*10000 + MINOR*100 + PATCH` (0.7.0 → 700). Raise the version before every upload.
- **Real billing**: build with `VITE_REVENUECAT_ANDROID_KEY=<public Android key>` (environment variable or a local `.env`, never committed). Without it the app uses the demo billing.

## 3. Upload key and Play App Signing — Owner

Google keeps the app signing key (Play App Signing); you keep only the **upload key**.

1. Create the upload key once (JDK 21 `keytool`), and store the file and passwords in a password manager plus an offline backup:

   ```powershell
   keytool -genkeypair -v -keystore assayla-upload.jks -keyalg RSA -keysize 4096 -validity 10000 -alias upload
   ```

2. Put the file outside the repository or in `android/` (ignored by git) and create `android/keystore.properties` (ignored by git):

   ```properties
   storeFile=../assayla-upload.jks
   storePassword=…
   keyAlias=upload
   keyPassword=…
   ```

3. `npm run android:aab` now produces a **signed** AAB. In CI the same values can come from secrets: `ASSAYLA_KEYSTORE_FILE`, `ASSAYLA_KEYSTORE_PASSWORD`, `ASSAYLA_KEY_ALIAS`, `ASSAYLA_KEY_PASSWORD`.

## 4. Play Console — Owner

1. Create the app (default language Ukrainian or English; category Business or Productivity — owner decision, TZ §12).
2. **Internal testing** → upload the signed AAB → add your own Google account → install on your phone from the testing link.
3. Subscriptions (Monetize → Products → Subscriptions): `pro_monthly`, `pro_yearly` (base plans monthly/yearly); add a **7-day free trial** offer to the yearly plan. Optional one-time product `pro_lifetime` (then set `FEATURE_FLAGS.proLifetime = true`). Regional prices are set here, never in code.
4. **Closed testing**: personal developer accounts created after 13 Nov 2023 need **≥ 12 testers opted in continuously for 14 days** before applying for production (https://support.google.com/googleplay/android-developer/answer/14151465). Start it right after internal testing works; collect testers early.
5. App content: privacy policy URL, Data safety form (drafts come in M9: `docs/PRIVACY_POLICY.md`), ads: none, target audience: adults.

## 5. RevenueCat — Owner

1. Create a project and an Android app with package `com.assayla.app`; connect the Play service account credentials (RevenueCat docs).
2. Entitlement **`pro`**; attach `pro_monthly`, `pro_yearly` (and `pro_lifetime` if used).
3. Offering **`default`** marked current, with packages Monthly, Annual (and Lifetime).
4. Give me the **public Android SDK key** (starts with `goog_`) — it is safe in the app, but is still passed only at build time.

## 6. Device check before each upload

Use **`docs/QA_CHECKLIST.md`** on 3 phones (install, cold start < 2 s, first 3 minutes, sharing to messengers, backup/restore, Pro purchase/restore with a licence tester, TalkBack, font size, dark theme, airplane mode). Everything that can be automated already runs in CI.

Done on the emulator (Pixel 7, Android 16) on 2026-11-29: install, splash, first-3-minutes flow, numeric keyboard with comma/dot, Android back button, edge-to-edge insets, card sharing through the Android share sheet.

## 7. Store listing — Owner

1. Texts in 6 languages: `docs/STORE_LISTING.md` (limits checked by `npm run listing:check`). Add the languages in Play Console → Store presence → Main store listing → Manage translations.
2. Screenshots: `npm run store:screenshots` → `builds/store-screenshots/<lang>/01…07.png` (1080×1920, demo data; 07 is an optional extra). Upload 01–06 (+07) per language.
3. Feature graphic 1024×500 and the 512×512 icon: the icon is `public/icon.svg` (export at 512 px); the feature graphic can reuse the peach background, the tag and the "Know your price" line.
4. Privacy policy: fill the placeholders in `docs/PRIVACY_POLICY.md`, publish it (GitHub Pages works: Settings → Pages), put the URL into Play Console and `LINKS.privacy` in `src/config.ts` (and `LINKS.terms`).
5. App content → Data safety: answers in `docs/DATA_SAFETY.md`.
