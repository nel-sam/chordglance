import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';

import { Type } from '../constants/theme';
import useTheme from '../hooks/useTheme';
import { bannerUnitId } from '../services/adMob';
import { useAds } from '../state/ads';
import { openPaywall } from '../state/paywall';

/** A standard 320×50 banner, so the space it takes never changes. */
const BANNER_HEIGHT = 50;

/**
 * A banner ad for Free users, with a way to remove ads. Its space is kept from the moment ads
 * are allowed, so nothing on screen moves when the ad loads.
 */
export function AdBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { showAds } = useAds();
  const [failed, setFailed] = useState(false);

  if (!showAds || !bannerUnitId || failed) return null;

  return (
    <View style={styles.wrap} testID="ad-banner">
      <Pressable accessibilityRole="button" onPress={() => void openPaywall()} hitSlop={8} style={styles.link}>
        <Text style={[Type.meta, { color: colors.accentText }]}>{t('remove-ads')}</Text>
      </Pressable>
      <View style={styles.slot}>
        <BannerAd unitId={bannerUnitId} size={BannerAdSize.BANNER} onAdFailedToLoad={() => setFailed(true)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 6,
  },
  link: {
    alignSelf: 'flex-end',
  },
  slot: {
    height: BANNER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
