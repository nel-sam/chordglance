import { Alert } from 'react-native';
import i18n from 'i18next';

import { presentProPaywall } from '../services/purchases';

/** Open the Pro paywall from any "Upgrade to Pro" button. Tells the person when the store can't be reached. */
export async function openPaywall(): Promise<void> {
  try {
    await presentProPaywall();
  } catch {
    Alert.alert(i18n.t('upgrade-to-pro'), i18n.t('paywall-failed'));
  }
}
