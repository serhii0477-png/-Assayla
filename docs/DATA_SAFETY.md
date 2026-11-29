# Google Play — Data safety (draft answers)

Prepared 2026-11-29 from what the app actually sends (checked by `tests/e2e/offline.spec.ts`: no
requests leave the app in the web build) and RevenueCat's official guidance:
https://www.revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety
(no "last updated" date on that page). **Owner:** compare with the Play Console form before
submitting — Google's form can change. Update this file if Firebase or any other SDK is added.

Data typed into the app (products, prices, photos, name) stays on the device and is **not
"collected"** in Google's sense (collected = sent off the device by the app).

## Data collection and security

| Question                                                              | Answer                                                                           |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Does your app collect or share any of the required user data types?   | **Yes** (purchase history, via RevenueCat, only when real billing is enabled)    |
| Is all of the user data collected by your app encrypted in transit?   | **Yes** (RevenueCat: "encrypts data in transit")                                 |
| Do you provide a way for users to request that their data is deleted? | **Yes** — by e-mail to the support address; we delete the customer in RevenueCat |
| Account creation                                                      | The app has **no accounts** (no account-deletion URL needed)                     |

## Data types

| Category / type                                           | Collected                                                        | Shared | Ephemeral | Required / optional | Purposes                     |
| --------------------------------------------------------- | ---------------------------------------------------------------- | ------ | --------- | ------------------- | ---------------------------- |
| **Financial info → Purchase history**                     | Yes                                                              | No     | No        | Required            | App functionality, Analytics |
| Location                                                  | No                                                               |        |           |                     |                              |
| Personal info (name, e-mail, …)                           | No (the greeting name stays on the device)                       |        |           |                     |                              |
| Photos and videos                                         | No (user-picked photos stay on the device)                       |        |           |                     |                              |
| Files and docs                                            | No (shared only by the user via the share sheet)                 |        |           |                     |                              |
| App activity, App info & performance                      | No                                                               |        |           |                     |                              |
| Device or other IDs                                       | No (no advertising ID; RevenueCat uses an anonymous app user ID) |        |           |                     |                              |
| Contacts, Messages, Audio, Calendar, Health, Web browsing | No                                                               |        |           |                     |                              |

Notes:

- "Shared" stays **No**: RevenueCat is our service provider; we use no attribution or other
  third-party integrations.
- Google Play Billing itself is Google's service and is not declared by the app.
- Android Auto Backup goes to the user's own Google account and is controlled by the user.

## Other App content answers (Play Console)

| Item                            | Suggested answer                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Ads                             | **No ads**                                                                                              |
| Target audience                 | 18+ (adults running a small business); not designed for children                                        |
| Privacy policy URL              | public URL of `docs/PRIVACY_POLICY.md` (owner publishes)                                                |
| App access                      | All functions available without login; Pro can be tested with a licence tester account                  |
| Content rating                  | Questionnaire: utility/productivity, no violence, no user-generated sharing inside the app, no gambling |
| Government / financial features | No (it is a calculator; it does not move money)                                                         |
