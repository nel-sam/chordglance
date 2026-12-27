import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, StyleSheet } from 'react-native';

import { visualizationLabelKeys } from '../components/charts/ChartView';
import { Text, View } from '../components/Themed';
import { BottomSheet } from '../components/ui/BottomSheet';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import Colors from '../constants/Colors';
import useColorScheme from '../hooks/useColorScheme';
import { adsService, eraseAllData, revenueCat, settingsService } from '../services';
import {
  NASHVILLE_KEY_MODES,
  THEMES,
  VISUALIZATIONS,
} from '../services/settingsService';
import { useSettings } from '../state/hooks';
import { useAds } from '../state/ads';
import { openPaywall } from '../state/paywall';
import { usePremium } from '../state/PremiumProvider';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const colors = Colors[useColorScheme()];
  const settings = useSettings();
  const { isPro } = usePremium();
  const { privacyOptionsRequired } = useAds();
  const [confirmingErase, setConfirmingErase] = useState(false);
  const [erasing, setErasing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const [supportId, setSupportId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void revenueCat?.supportId().then((id) => {
      if (active) setSupportId(id);
    });
    return () => {
      active = false;
    };
  }, []);

  const restore = async () => {
    if (!revenueCat) return;
    setRestoring(true);
    setRestoreMessage(null);
    try {
      setRestoreMessage(t((await revenueCat.restore()) ? 'restore-done' : 'restore-none'));
    } catch {
      setRestoreMessage(t('restore-failed'));
    } finally {
      setRestoring(false);
    }
  };

  const copySupportId = async () => {
    if (!supportId) return;
    await Clipboard.setStringAsync(supportId);
    setCopied(true);
  };

  const erase = async () => {
    setErasing(true);
    try {
      await eraseAllData();
    } finally {
      setErasing(false);
      setConfirmingErase(false);
    }
    // Other screens may show songs or setlists that no longer exist.
    if (router.canDismiss()) {
      router.dismissAll();
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <SettingGroup
        title={t('default-view')}
        description={t('default-view-hint')}
        options={VISUALIZATIONS.map((id) => ({ value: id, label: t(visualizationLabelKeys[id]) }))}
        selected={settings.defaultVisualization}
        onSelect={(value) => settingsService.update({ defaultVisualization: value })}
      />

      <SettingGroup
        title={t('nashville-key')}
        description={t('nashville-key-hint')}
        options={NASHVILLE_KEY_MODES.map((mode) => ({ value: mode, label: t(`nashville-key-${mode}`) }))}
        selected={settings.nashvilleKeyMode}
        onSelect={(value) => settingsService.update({ nashvilleKeyMode: value })}
      />

      <SettingGroup
        title={t('theme')}
        options={THEMES.map((theme) => ({ value: theme, label: t(`theme-${theme}`) }))}
        selected={settings.theme}
        onSelect={(value) => settingsService.update({ theme: value })}
      />

      <View style={[styles.group, { borderTopColor: colors.border }]}>
        <Text style={[styles.groupTitle, { color: colors.text }]}>{t('plan')}</Text>
        <Text style={[styles.description, { color: colors.textMuted }]}>
          {isPro ? t('plan-pro') : t('plan-free')}
        </Text>
        <View style={styles.planButtons}>
          {isPro ? null : (
            <Pressable
              accessibilityRole="button"
              onPress={() => void openPaywall()}
              style={[styles.upgrade, { backgroundColor: colors.accent }]}>
              <Text style={[styles.upgradeText, { color: colors.onAccent }]}>{t('upgrade-to-pro')}</Text>
            </Pressable>
          )}
          {revenueCat ? (
            <Pressable
              accessibilityRole="button"
              disabled={restoring}
              onPress={() => void restore()}
              style={[styles.eraseButton, { borderColor: colors.border }]}>
              <Text style={[styles.upgradeText, { color: colors.text }]}>{t('restore-purchases')}</Text>
            </Pressable>
          ) : null}
        </View>
        {restoreMessage ? (
          <Text accessibilityRole="alert" style={[styles.description, { color: colors.accentText }]}>
            {restoreMessage}
          </Text>
        ) : null}
        <Text style={[styles.description, { color: colors.textMuted }]}>
          {t(Platform.OS === 'android' ? 'pro-account-note-android' : 'pro-account-note-ios')}
        </Text>
        {privacyOptionsRequired && !isPro ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void adsService.showPrivacyOptions().catch(() => undefined)}
            style={[styles.eraseButton, { borderColor: colors.border }]}>
            <Text style={[styles.upgradeText, { color: colors.text }]}>{t('ad-privacy-choices')}</Text>
          </Pressable>
        ) : null}
        {supportId ? (
          <View style={styles.supportRow}>
            <View style={styles.supportText}>
              <Text style={[styles.optionText, { color: colors.text }]}>{t('support-id')}</Text>
              <Text selectable style={[styles.description, { color: colors.textMuted }]}>
                {supportId}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('copy-support-id')}
              onPress={() => void copySupportId()}
              style={[styles.eraseButton, styles.copyButton, { borderColor: colors.border }]}>
              <Text style={[styles.upgradeText, { color: colors.text }]}>{copied ? t('copied') : t('copy')}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <View style={[styles.group, { borderTopColor: colors.border }]}>
        <Text style={[styles.groupTitle, { color: colors.text }]}>{t('erase-data')}</Text>
        <Text style={[styles.description, { color: colors.textMuted }]}>{t('erase-data-hint')}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setConfirmingErase(true)}
          style={[styles.eraseButton, { borderColor: colors.danger }]}>
          <Text style={[styles.upgradeText, { color: colors.danger }]}>{t('erase-data-button')}</Text>
        </Pressable>
      </View>

      <BottomSheet
        visible={confirmingErase}
        onClose={() => (erasing ? undefined : setConfirmingErase(false))}
        testID="erase-sheet">
        <View style={styles.sheetContent}>
          <View style={[styles.warningIcon, { backgroundColor: colors.danger }]}>
            <FontAwesomeIcon icon={faTriangleExclamation} size={24} color={colors.onDanger} />
          </View>
          <Text accessibilityRole="header" style={[styles.sheetTitle, { color: colors.text }]}>
            {t('erase-data-title')}
          </Text>
          <Text style={[styles.sheetMessage, { color: colors.textMuted }]}>{t('erase-data-message')}</Text>
          <Text style={[styles.sheetMessage, styles.sheetWarning, { color: colors.danger }]}>
            {t('erase-data-warning')}
          </Text>
          <View style={styles.sheetButtons}>
            <PrimaryButton
              label={t('erase-data-confirm')}
              fill={colors.danger}
              textColor={colors.onDanger}
              disabled={erasing}
              onPress={() => void erase()}
            />
            <PrimaryButton
              label={t('cancel')}
              variant="raised"
              fill={colors.surface}
              disabled={erasing}
              onPress={() => setConfirmingErase(false)}
            />
          </View>
        </View>
      </BottomSheet>
    </ScrollView>
  );
}

function SettingGroup<T extends string>({
  title,
  description,
  options,
  selected,
  onSelect,
}: {
  title: string;
  description?: string;
  options: { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  const colors = Colors[useColorScheme()];

  return (
    <View style={[styles.group, { borderTopColor: colors.border }]} accessibilityRole="radiogroup">
      <Text style={[styles.groupTitle, { color: colors.text }]}>{title}</Text>
      {description ? <Text style={[styles.description, { color: colors.textMuted }]}>{description}</Text> : null}
      {options.map((option) => {
        const isSelected = option.value === selected;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            onPress={() => onSelect(option.value)}
            style={styles.option}>
            <View
              style={[
                styles.radio,
                { borderColor: isSelected ? colors.accent : colors.border },
              ]}>
              {isSelected ? <View style={[styles.radioDot, { backgroundColor: colors.accent }]} /> : null}
            </View>
            <Text style={[styles.optionText, { color: colors.text }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 680,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 48,
  },
  group: {
    paddingVertical: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  groupTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 4,
  },
  option: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  optionText: {
    fontSize: 16,
  },
  upgrade: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 18,
    marginTop: 8,
  },
  planButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    marginBottom: 8,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  supportText: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  copyButton: {
    marginTop: 0,
  },
  eraseButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 2,
    marginTop: 8,
  },
  sheetContent: {
    backgroundColor: 'transparent',
    paddingHorizontal: 20,
    gap: 12,
  },
  warningIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 24,
    fontWeight: '800',
  },
  sheetMessage: {
    fontSize: 16,
    lineHeight: 22,
  },
  sheetWarning: {
    fontWeight: '700',
  },
  sheetButtons: {
    backgroundColor: 'transparent',
    gap: 8,
    marginTop: 8,
  },
  upgradeText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
