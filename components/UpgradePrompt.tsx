import { ReactNode, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet } from 'react-native';

import Colors from '../constants/Colors';
import useColorScheme from '../hooks/useColorScheme';
import { FeatureId, FREE_CUSTOM_SONG_LIMIT } from '../services/premium';
import { openPaywall } from '../state/paywall';
import { Text, View } from './Themed';

function featureKey(featureId: FeatureId) {
  return featureId.toLowerCase().replace(/_/g, '-');
}

export function UpgradePrompt({ feature, onDismiss }: { feature: FeatureId | null; onDismiss: () => void }) {
  const { t } = useTranslation();
  const colors = Colors[useColorScheme()];
  const key = feature ? featureKey(feature) : '';

  function upgrade() {
    onDismiss();
    void openPaywall();
  }

  return (
    <Modal visible={feature !== null} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={[styles.overlay, { backgroundColor: colors.scrim }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('not-now')}
          onPress={onDismiss}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.dialog, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]} accessibilityViewIsModal>
          <Text style={[styles.title, { color: colors.text }]}>{t(`upgrade-title-${key}`)}</Text>
          <Text style={[styles.message, { color: colors.textMuted }]}>
            {t(`upgrade-message-${key}`, { limit: FREE_CUSTOM_SONG_LIMIT })}
          </Text>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onDismiss}
              style={[styles.secondary, { borderColor: colors.border }]}>
              <Text style={[styles.secondaryText, { color: colors.text }]}>{t('not-now')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={upgrade}
              style={[styles.primary, { backgroundColor: colors.accent }]}>
              <Text style={[styles.primaryText, { color: colors.onAccent }]}>{t('upgrade-to-pro')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Show the upgrade message for a feature from anywhere on a screen. */
export function useUpgradePrompt(): { promptUpgrade: (feature: FeatureId) => void; upgradePrompt: ReactNode } {
  const [feature, setFeature] = useState<FeatureId | null>(null);
  const promptUpgrade = useCallback((value: FeatureId) => setFeature(value), []);
  return {
    promptUpgrade,
    upgradePrompt: <UpgradePrompt feature={feature} onDismiss={() => setFeature(null)} />,
  };
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    padding: 22,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  message: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 21,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 24,
  },
  secondary: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 14,
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  primary: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
