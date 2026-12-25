You are a senior React Native engineer working on an existing Expo
application called ChordGlance.

============================================================
MILESTONE 2: REAL PRO SUBSCRIPTIONS (APP STORE AND GOOGLE PLAY)
============================================================

GOAL

Replace the development-only Pro flag with real, paid ChordGlance Pro
subscriptions sold through the Apple App Store and Google Play, and
walk the developer through every manual step needed to make them work.

IMPORTANT: THE DEVELOPER IS NEW TO THIS

The developer has never set up in-app purchases, App Store Connect
products, Google Play Console products, store agreements, sandbox
testing or EAS builds. Treat this as a guided project, not just a
coding task.

For every manual step (anything done in a website, a store console,
on a device, or that involves money, contracts or identity):

- Stop and explain what the step is for, in plain language, before
  asking the developer to do it.
- Give numbered, click-by-click instructions: which site, which menu,
  which button, what to type in each field.
- Explain any store jargon the first time it appears (for example:
  subscription group, base plan, offer, entitlement, sandbox tester,
  license tester, internal testing track, bundle identifier,
  application ID, service account, shared secret, StoreKit).
- Say up front if a step involves waiting (account verification, tax
  or banking review, product review). Some take days. Plan the order
  so waiting steps start as early as possible.
- Say what the developer should see when the step has worked, and what
  to do if it did not.
- Wait for the developer to confirm the step is done before moving on.
- Keep a running checklist of manual steps in a new file,
  docs/subscriptions-setup.md: done, in progress, waiting on review.
  Update it as you go so the developer can pick up where they left off.

Do not guess at current store console layouts or policies from memory.
Look up the current official documentation (Apple, Google, Expo/EAS
and the chosen purchases library) before writing instructions, and
link to the pages you used.

SECRETS AND SAFETY

- Never ask the developer to paste private keys, service account JSON
  files, App Store Connect API keys or shared secrets into the chat.
- Never commit secrets to the repository. Public SDK keys that are
  designed to ship inside the app are fine; anything marked secret is
  not. Add any secret files to .gitignore and say where they belong
  (EAS secrets, the purchases provider's dashboard, etc.).
- Before adding any dependency, vet it (publisher, maintenance,
  downloads, known vulnerabilities, licence, install scripts) and get
  the developer's approval.
- Do not submit anything to App Review or publish anything to a public
  Play track without the developer's explicit go-ahead.

------------------------------------------------------------
CURRENT STATE OF THE CODE (INSPECT BEFORE CHANGING ANYTHING)
------------------------------------------------------------

Milestone 1 built the Free/Pro structure. Reuse it; do not rebuild it.

- services/premium.ts
  - Features: the Pro feature IDs. Currently UNLIMITED_CUSTOM_SONGS,
    SETLISTS, CUSTOM_SECTIONS and IMPORT_EXPORT (import/export has no
    feature built yet).
  - FREE_CUSTOM_SONG_LIMIT = 5.
  - EntitlementSource interface: getEntitlements() and subscribe().
    This is the seam for the real store integration.
  - DevFlagEntitlementSource: grants every Pro feature when
    config/dev.ts DEV_FORCE_PRO is true, and only in __DEV__ builds.
  - PremiumService: hasFeature, requireFeature, isPro.
- services/index.ts creates the app-wide PremiumService with the dev
  flag source. Swapping the source here should be the main wiring
  change.
- Services enforce Pro rules (songService, setlistService) with
  requireFeature. Feature code must not need to change.
- state/PremiumProvider.tsx exposes usePremium(); components/FeatureGate
  and components/UpgradePrompt use it.
- app/upgrade.tsx is a placeholder Pro screen that says purchasing is
  "coming soon".
- app/settings.tsx shows the current plan (Free or Pro).
- Transposition is FREE for everyone. Do not gate it.
- Translations live in translations/en.json and translations/es.json.
  Every new user-facing string needs both.
- app.json has no ios.bundleIdentifier or android.package yet. The app
  currently runs in Expo Go, which cannot make in-app purchases, so a
  development build (EAS) will be needed.
- Tests: Jest with jest-expo, unit tests next to services, integration
  tests in __tests__/integration using expo-router/testing-library.

------------------------------------------------------------
1. DECISIONS TO MAKE WITH THE DEVELOPER FIRST
------------------------------------------------------------

Ask these before writing code, explain the trade-offs, and give a
recommendation for each:

A. Purchases approach
   - A hosted subscription service with a React Native SDK (for
     example RevenueCat), which handles receipt validation, renewals,
     cross-platform entitlement and a dashboard, versus
   - a direct store library (for example expo-iap or
     react-native-iap), which needs its own receipt validation for
     reliable subscription status.
   Explain cost, effort, security (client-only checks can be
   bypassed) and how each fits Expo and EAS.

B. What Pro costs and how it is sold
   - Monthly, annual, or both. Optional lifetime purchase.
   - Prices, or price tiers, per store.
   - Free trial or introductory offer, if any.
   - Product IDs. Propose a clear, permanent naming scheme (product IDs
     cannot be reused once created).

C. App identity
   - iOS bundle identifier and Android application ID is
     com.nrsdev.chordglance

Record the decisions in docs/subscriptions-setup.md.

------------------------------------------------------------
2. MANUAL SETUP (GUIDE THE DEVELOPER THROUGH EACH STEP)
------------------------------------------------------------

Order these so that slow reviews start early. Expected areas,
to be confirmed against current documentation:

Apple
- Apple Developer Program membership.
- App Store Connect: the Paid Applications agreement, tax forms and
  banking details (purchases do not work until these are active).
- Register the bundle identifier and create the app record.
- Create the subscription group and subscription products, with
  prices, localised names and descriptions (English and Spanish), and
  the review screenshot.
- Create sandbox tester accounts and explain how to sign in with one on
  a device.
- Any keys or shared secrets the chosen purchases approach needs.

Google
- Google Play Console developer account and identity verification.
- Payments profile / merchant account.
- Create the app, and explain why Google requires an uploaded build
  (internal testing track) before subscriptions can be created and
  tested.
- Create the subscriptions and base plans with prices and
  localisations.
- Add license testers and internal testers, and explain how testers
  join the internal test.
- Any service account or API access the chosen purchases approach
  needs.

Purchases provider (if one is chosen)
- Create the project and the iOS and Android apps.
- Connect it to both stores.
- Create one entitlement for Pro and attach all products to it.
- Set up offerings/packages that the app will display.

Expo / EAS
- Install and log in to EAS CLI, configure the project, and create a
  development build for iOS (simulator and device) and Android.
- Explain the difference between Expo Go, a development build and a
  production build, and how to run each from VS Code.

------------------------------------------------------------
3. CODE CHANGES
------------------------------------------------------------

A. Store entitlement source
- Implement a new EntitlementSource backed by the chosen purchases
  library. Map the active Pro entitlement to every feature in
  ALL_PRO_FEATURES.
- Swap it in at services/index.ts. Keep DEV_FORCE_PRO working in
  development builds so the app can still be tested as Pro without
  buying anything.
- Notify subscribers when the entitlement changes (purchase, renewal,
  expiry, refund, restore).
- Cache the last known entitlement locally so Pro keeps working
  offline and at app start, and refresh it from the store when
  possible. Decide and document how long a cached entitlement is
  trusted.
- Load entitlements during app start (hooks/useCachedResources.ts)
  without blocking the app for long if the store is slow or offline.
- Do not change feature code: songs, setlists and custom sections must
  keep using hasFeature/requireFeature.
- When Pro lapses, keep all user data, as Milestone 1 already does.

B. Upgrade screen (app/upgrade.tsx)
- Show the real products with localised prices and billing periods
  fetched from the store. Never hard-code prices.
- Purchase button(s) with loading, success, cancelled and error
  states. A cancelled purchase is not an error.
- Restore Purchases button (required by Apple).
- Show what the subscription includes, that it renews automatically,
  and how to cancel, plus links to the Terms of Use and Privacy Policy
  (store requirements; confirm current rules).
- Handle "store not available" and "no products returned" with a
  helpful message, especially in Expo Go.
- Existing upgrade prompts (UpgradePrompt) should lead here.

C. Settings screen (app/settings.tsx)
- Show the plan and, for Pro, the renewal or expiry date when known.
- Restore Purchases.
- A Manage Subscription link that opens the correct store page for
  the platform.

D. Configuration
- Add the bundle identifier, application ID and any config plugins the
  purchases library needs to app.json.
- Add eas.json build profiles (development, preview, production).
- Keep public SDK keys in config; keep secrets out of the repository.

E. Local storage and export/import feature
- ChordGlance will now support cloud storage and will not have accounts.
  This means we have no way to restore a user's data between installs or
  when they get a new phone and reinstall the app. We need to offer an export
  feature that exports all the saved songs, set lists, etc to a json file. ChordGlance then
  needs a feature to import that same JSON file into local settings so that the JSON file can 
  be deleted or moved after the fact.
- Add messaging in the Pro sign up screen and in the settings page stating that the app does not
  save data between installs. In the settings page this is where we will expose the export/import
  data feature.

------------------------------------------------------------
4. TESTING
------------------------------------------------------------

Automated
- Unit tests for the new entitlement source with the purchases SDK
  mocked: active, expired, purchase, restore, cancelled purchase,
  network failure, cached entitlement offline.
- Integration tests for the upgrade screen states and for features
  unlocking after a (mocked) purchase and locking after expiry.
- All existing tests must keep passing.

Manual (write a step-by-step test script for the developer)
- iOS: buy, restore, cancel and let the subscription expire using a
  sandbox account (explain that sandbox renewals are accelerated).
- Android: the same with a license tester on the internal testing
  track.
- Reinstall the app and restore.
- Airplane mode after purchase: Pro stays active.
- The sixth custom song, setlists and custom section types unlock
  after purchase and lock again after expiry, with no data lost.

------------------------------------------------------------
5. BEFORE RELEASE
------------------------------------------------------------

Produce a release checklist in docs/subscriptions-setup.md and walk
the developer through it:

- Privacy Policy and Terms of Use URLs (and where to host them).
- App Store privacy details ("nutrition label") and the Google Play
  Data safety form, updated for purchases and any purchases SDK.
- App Review notes explaining how to reach the paywall.
- Submitting the subscription products together with the app version
  that uses them (Apple requires this for first-time products).
- Moving from internal testing to production on Google Play.

------------------------------------------------------------
DELIVERABLES
------------------------------------------------------------

- Working Pro subscriptions on iOS and Android, sold through the
  stores and unlocked through the existing entitlement system.
- docs/subscriptions-setup.md: decisions, manual-step checklist,
  testing script and release checklist.
- Tests as described above.
- A short summary of anything left for the developer to do, and what
  is waiting on Apple or Google review.
