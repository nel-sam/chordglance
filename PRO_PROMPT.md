# Prompt: add AdMob ads and Pro to an app without accounts

Copy everything below the line into a new AI session, and fill in the brackets first.

---

I want to add AdMob ads and a paid "Pro" option to my Expo / React Native app **chordglance** (iOS bundle id `com.nrsdev.chordglance`, Android package `com.nrsdev.chordglance`), at `/Users/nelson/Source/nel-sam/chordglance`. Pro removes the ads and unlocks features listed in Features object in premium.ts file.

The app has no ads today. Adding them is part of this work.

This app has **no login and no server**. Pro is a **one-time purchase of $5.99** (a non-consumable in-app purchase, not a subscription), bought through RevenueCat with an anonymous RevenueCat user. The app trusts RevenueCat's entitlement on the phone. There is no webhook and no API.

Walk me through it one step at a time, and wait for me to finish each step before giving the next. I do the store, AdMob and RevenueCat console work; you do the code. Stay on the app's current branch and don't commit anything until I've reviewed the changes. Never ask me to paste a private key, a service account JSON or a secret API key into the chat. Public SDK keys (`appl_…`, `goog_…`) are fine.

I've done this before for three apps that have accounts. These are the things that tripped me up. Plan for them from the start:

**Before anything else**
- App Store Connect: the Paid Apps agreement, banking and tax forms must be complete. Play Console: the payments profile must be set up. Neither store sells anything without them.
- Copy the bundle id and package name exactly from the project files. A typo in the RevenueCat Play setup showed up only as a vague "500" error on product import.

**Google Play**
- Play won't let you create in-app products until a build that includes the billing library has been uploaded. Upload one to the internal testing track first.
- Create Pro as a one-time product (Monetize → Products → One-time products), not a subscription.
- Play refunds any purchase that isn't acknowledged within 3 days. RevenueCat acknowledges automatically, so don't add billing code of our own.
- Every upload needs a new versionCode (`android.versionCode` in the Expo config, or EAS auto-increment). Play refuses one it has seen before, even if the release was discarded.
- RevenueCat needs a Google Cloud service account with access in Play Console. New service account access can take up to a day to start working.

**App Store**
- Create Pro as a **Non-Consumable** in-app purchase, not a subscription.
- Apple only reviews a first in-app purchase together with a new app version. Add it from the version page ("In-App Purchases and Subscriptions"), not with "Add for Review" on the purchase.
- The purchase needs a display name and description per language, plus a review screenshot of the purchase screen.
- Take the review screenshot from a development build in the simulator once the paywall shows.
- Decide whether Family Sharing is on. For a non-consumable it can be turned on later, but never turned off.
- The In-App Purchase key (`.p8`) for RevenueCat can be downloaded only once. Keep it in a password manager. I already have one for my developer account, so check whether it can be reused.

**Prices and tax**
- Each store sets its own prices per country, and prices include VAT. I live in Spain: the stores collect and pay the VAT, but I still have my own filings to do.
- $5.99 is the US price. Each store fills in the other countries from it, and I can adjust them.

**RevenueCat**
- Use one RevenueCat project for this app, named after the app without the `nrsdev-` prefix. Add the App Store app and the Play Store app, then create the `pro` entitlement and a default offering with one `$rc_lifetime` package.
- RevenueCat imports the products from the stores but doesn't set prices. A refund in either store removes Pro automatically.
- Build the paywall in RevenueCat's paywall editor so it matches the app's look, with a translation for every language the app supports. If the app has its own language setting, use `Purchases.overridePreferredUILocale` so the paywall follows it.

**No-account rules**
- Apple requires a visible **Restore purchases** button when there's no account. Put it in Settings next to "Upgrade to Pro".
- Pro is tied to the person's Apple ID or Google account. It comes back on a new phone, or after a reinstall, through Restore, but it doesn't carry over between iOS and Android. Say so in the app or the store description.
- To give friends free Pro, I grant a lifetime promotional entitlement in RevenueCat, which needs their RevenueCat user id. Without accounts that's an anonymous id (`$RCAnonymousID:…`), so show it in Settings as a copyable "Support ID".

**AdMob**
- In AdMob, add chordglance twice, once for iOS and once for Android, and link each to its store listing. Each gets its own app ID (`ca-app-pub-…~…`) and its own ad unit IDs. App IDs and ad unit IDs aren't secret.
- Use Google's test ad unit IDs in development builds, and the real ones only in release builds. Never tap real ads on my own phone: AdMob can suspend the account for it.
- Publish `app-ads.txt` at the root of my website (`/Users/nelson/Source/nel-sam/portfolio/app-ads.txt`, deployed by pushing master), with the line AdMob gives. The site must also be the developer website in both store listings, or AdMob limits the ads. `https://www.nelsonsamayoa.com/app-ads.txt` doesn't exist yet, so this also helps my other AdMob apps.
- I live in Spain and have users in the EU, so ads need GDPR consent. Create a GDPR message in AdMob → Privacy & messaging, and show it through Google's consent SDK (UMP) before requesting ads.
- iOS: no App Tracking Transparency prompt. Without it, AdMob doesn't get the advertising ID (IDFA), and the App Store privacy answers below say "no tracking". Ask me before adding the prompt, because those answers would change.
- Play Console → App content → **Ads**: declare that the app contains ads. In **Target audience**, choose ages 13 and up. A younger audience brings Google's Families ad rules.
- New AdMob apps can show few or no ads for the first days, until AdMob has reviewed the app. That's normal.

**Code**
- Use `react-native-purchases` and `react-native-purchases-ui` (RevenueCat's paywall), and `react-native-google-mobile-ads` for ads and consent. Put the AdMob app IDs in its Expo config plugin in `app.json`. Neither purchases nor ads work in Expo Go: they need a development build (`expo-dev-client`, EAS Build or `expo run:ios` / `expo run:android`).
- `app.json` has no `ios.bundleIdentifier` or `android.package` yet. Set them to `com.nrsdev.chordglance` so they match the stores exactly.
- "Upgrade to Pro" goes in Settings and next to the ads. Tapping it opens the paywall directly: there's no login page.
- Pro users never see an ad, not even briefly at launch: request ads only after the Pro status is known, and hide them as soon as Pro is bought or restored.
- Follow the app's conventions, and update the Jest tests (`__tests__`).

**Legal**
- Link Apple's standard Terms of Use (https://www.apple.com/legal/internet-services/itunes/dev/stdeula/) in the paywall and in the App Store description.
- The paywall says clearly that it's a one-time payment, with no subscription.
- Update this app's section of my privacy policy (`/Users/nelson/Source/nel-sam/portfolio/no-collection-policy.html`) to mention AdMob ads (with a link to Google's advertising policy, like my other apps' sections), and RevenueCat and the stores handling purchases.

**Store privacy forms and review access**
- App Store Connect → App Privacy, and Play Console → Monitor and improve → Policy and programs → App content → Data safety. Both must list every kind of data the app or its libraries collect, including what AdMob and RevenueCat collect.
- RevenueCat with an anonymous user: Apple → Purchases → **Purchase History**, for App Functionality, not linked to the user, no tracking. Play → **Purchase history**, collected, optional (only when someone buys), for App functionality.
- AdMob, Apple: Location → **Coarse Location**, Identifiers → **Device ID**, Usage Data → **Advertising Data**, Diagnostics → **Crash Data** and **Performance Data**. Purposes: Third-Party Advertising (Analytics for the diagnostics). Not linked to the user, no tracking (as long as there's no tracking prompt).
- AdMob, Play: **Approximate location**, **Device or other IDs**, **App interactions**, **Crash logs** and **Diagnostics**. All collected, shared with Google and required, for advertising, analytics and fraud prevention. No precise location, as long as the app asks for no location permission.
- No login means: in Play's App content → **App access**, choose "All functionality is available without special access", and leave App Store Connect's "Sign-in required" unticked. No account-deletion page is needed.
- Put the privacy policy URL (`https://www.nelsonsamayoa.com/no-collection-policy.html`) in both stores.

**Testing**
- iOS: a sandbox tester account in App Store Connect, on a TestFlight build or a real phone.
- Android: add my Google account under License testing, and install from the internal testing link in the Play Store, not from a local build.
- Ads: check that test ads show without Pro, that the consent message appears on first launch (use a test device set to the EEA, as the consent SDK allows), and that ads disappear right after buying and after Restore.

Start by reading the app's code and telling me what you'll change, then give me the first console step.
