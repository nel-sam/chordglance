/* eslint-env jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Native purchase SDKs. Tests see a Free user with no purchases unless they change these.
jest.mock('react-native-purchases', () => {
  const noPurchases = { entitlements: { active: {}, all: {} } };
  return {
    __esModule: true,
    default: {
      configure: jest.fn(),
      getCustomerInfo: jest.fn(() => Promise.resolve(noPurchases)),
      addCustomerInfoUpdateListener: jest.fn(),
      restorePurchases: jest.fn(() => Promise.resolve(noPurchases)),
      getAppUserID: jest.fn(() => Promise.resolve('$RCAnonymousID:test-user')),
    },
  };
});
jest.mock('react-native-purchases-ui', () => {
  const PAYWALL_RESULT = {
    NOT_PRESENTED: 'NOT_PRESENTED',
    ERROR: 'ERROR',
    CANCELLED: 'CANCELLED',
    PURCHASED: 'PURCHASED',
    RESTORED: 'RESTORED',
  };
  return {
    __esModule: true,
    PAYWALL_RESULT,
    default: { presentPaywallIfNeeded: jest.fn(() => Promise.resolve(PAYWALL_RESULT.CANCELLED)) },
  };
});
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));

// AdMob and Google's consent SDK. Consent is granted and ads load at once.
jest.mock('react-native-google-mobile-ads', () => {
  const { View } = require('react-native');
  const interstitials = [];
  const createForAdRequest = jest.fn(() => {
    const listeners = {};
    const ad = {
      // Loads a moment later (not on a timer: the router tests fake timers), after the app has added its listeners.
      load: jest.fn(() => Promise.resolve().then(() => (listeners.loaded ?? []).forEach((listener) => listener()))),
      show: jest.fn(() => Promise.resolve()),
      addAdEventListener: jest.fn((event, listener) => {
        (listeners[event] ??= []).push(listener);
        return () => undefined;
      }),
    };
    interstitials.push(ad);
    return ad;
  });
  return {
    __esModule: true,
    default: () => ({ initialize: jest.fn(() => Promise.resolve([])) }),
    AdsConsent: {
      gatherConsent: jest.fn(() => Promise.resolve({ canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' })),
      showPrivacyOptionsForm: jest.fn(() => Promise.resolve({})),
    },
    AdsConsentDebugGeography: { DISABLED: 0, EEA: 1, NOT_EEA: 2 },
    AdsConsentPrivacyOptionsRequirementStatus: { UNKNOWN: 'UNKNOWN', REQUIRED: 'REQUIRED', NOT_REQUIRED: 'NOT_REQUIRED' },
    AdEventType: { LOADED: 'loaded', ERROR: 'error', CLOSED: 'closed' },
    BannerAdSize: { BANNER: 'BANNER' },
    BannerAd: (props) => require('react').createElement(View, { testID: 'banner-ad', ...props }),
    InterstitialAd: { createForAdRequest },
    __interstitials: interstitials,
  };
});
