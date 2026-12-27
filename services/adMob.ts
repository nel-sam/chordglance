import { Platform } from 'react-native';
import mobileAds, {
  AdEventType,
  AdsConsent,
  AdsConsentDebugGeography,
  AdsConsentPrivacyOptionsRequirementStatus,
  InterstitialAd,
} from 'react-native-google-mobile-ads';

import { AdsSdk, adUnitId } from './ads';

const development = typeof __DEV__ !== 'undefined' && __DEV__;

export const bannerUnitId = adUnitId('banner', Platform.OS, development);
export const interstitialUnitId = adUnitId('interstitial', Platform.OS, development);

/** react-native-google-mobile-ads behind the AdsSdk interface. Null where there are no ads (web). */
export const adMobSdk: AdsSdk | null = bannerUnitId
  ? {
    async gatherConsent() {
      // Development builds act as if in the EEA, so the GDPR message can be tested from anywhere
      // (on simulators and emulators; a real phone must be added as a UMP test device).
      const info = await AdsConsent.gatherConsent(
        development ? { debugGeography: AdsConsentDebugGeography.EEA } : undefined,
      );
      return {
        canRequestAds: info.canRequestAds,
        privacyOptionsRequired:
            info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
      };
    },
    async showPrivacyOptions() {
      await AdsConsent.showPrivacyOptionsForm();
    },
    async initialize() {
      await mobileAds().initialize();
    },
    createInterstitial(unitId) {
      const ad = InterstitialAd.createForAdRequest(unitId);
      const events = { loaded: AdEventType.LOADED, error: AdEventType.ERROR, closed: AdEventType.CLOSED } as const;
      return {
        load: () => ad.load(),
        show: () => ad.show(),
        on: (event, listener) => ad.addAdEventListener(events[event], listener),
      };
    },
  }
  : null;
