/**
 * Public identifiers for purchases. None of these are secrets: RevenueCat's public SDK keys
 * are meant to ship inside the app.
 */

/** RevenueCat public SDK keys, one per store. */
export const REVENUECAT_API_KEYS = {
  ios: 'appl_MjYKJgCItcqEnumXvtRhgPBOuvt',
  android: 'goog_RlDpSvuAzphzcpLdscVfQhmynLP',
} as const;

/** The RevenueCat entitlement that unlocks Pro. Both stores' products are attached to it. */
export const PRO_ENTITLEMENT_ID = 'chordglance_pro';

/**
 * AdMob app and ad unit IDs. Release builds only: development builds always use Google's test
 * ads (see services/ads.ts), so nobody taps a real ad while testing. The app IDs are also in
 * app.json, in the react-native-google-mobile-ads plugin.
 */
export const ADMOB = {
  ios: {
    appId: 'ca-app-pub-8911581163547766~1887589163',
    banner: 'ca-app-pub-8911581163547766/5510093227',
    interstitial: 'ca-app-pub-8911581163547766/5326260395',
  },
  android: {
    appId: 'ca-app-pub-8911581163547766~8261425825',
    banner: 'ca-app-pub-8911581163547766/3027400113',
    interstitial: 'ca-app-pub-8911581163547766/4015059051',
  },
} as const;

/** A full-screen ad on every this-many songs opened from My Songs, */
export const INTERSTITIAL_EVERY_SONGS = 5;
/** and never sooner than this after the last one. */
export const INTERSTITIAL_MIN_GAP_MS = 3 * 60 * 1000;
