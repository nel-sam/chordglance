import { Platform } from 'react-native';
import Purchases from 'react-native-purchases';
import RevenueCatUI, { PAYWALL_RESULT } from 'react-native-purchases-ui';

import { PRO_ENTITLEMENT_ID, REVENUECAT_API_KEYS } from '../config/monetization';
import { PurchasesClient } from './revenueCat';

/** RevenueCat's key for this platform, or null where purchases are not sold (web). */
export function revenueCatApiKey(os: string = Platform.OS): string | null {
  if (os === 'ios') return REVENUECAT_API_KEYS.ios;
  if (os === 'android') return REVENUECAT_API_KEYS.android;
  return null;
}

/** The RevenueCat SDK behind the PurchasesClient interface. */
export const revenueCatClient: PurchasesClient = {
  configure: (apiKey) => Purchases.configure({ apiKey }),
  getCustomerInfo: () => Purchases.getCustomerInfo(),
  addCustomerInfoUpdateListener: (listener) => Purchases.addCustomerInfoUpdateListener(listener),
  restorePurchases: () => Purchases.restorePurchases(),
  getAppUserID: () => Purchases.getAppUserID(),
};

/**
 * Show RevenueCat's paywall (built in the RevenueCat dashboard), unless Pro is already active.
 * A purchase reaches the app through the customer info listener. Resolves true when the
 * person bought or restored Pro.
 */
export async function presentProPaywall(): Promise<boolean> {
  if (!revenueCatApiKey()) return false;
  const result = await RevenueCatUI.presentPaywallIfNeeded({ requiredEntitlementIdentifier: PRO_ENTITLEMENT_ID });
  return result === PAYWALL_RESULT.PURCHASED || result === PAYWALL_RESULT.RESTORED;
}
