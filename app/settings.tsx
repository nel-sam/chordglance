import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { visualizationLabelKeys } from '../components/charts/ChartView';
import { Text, View } from '../components/Themed';
import Colors from '../constants/Colors';
import useColorScheme from '../hooks/useColorScheme';
import { settingsService } from '../services';
import {
  NASHVILLE_KEY_MODES,
  THEMES,
  VISUALIZATIONS,
} from '../services/settingsService';
import { useSettings } from '../state/hooks';
import { usePremium } from '../state/PremiumProvider';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const colors = Colors[useColorScheme()];
  const settings = useSettings();
  const { isPro } = usePremium();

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
        <Text style={[styles.description, { color: colors.muted }]}>
          {isPro ? t('plan-pro') : t('plan-free')}
        </Text>
        {isPro ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/upgrade')}
            style={[styles.upgrade, { backgroundColor: colors.accent }]}>
            <Text style={[styles.upgradeText, { color: colors.accentForeground }]}>{t('upgrade-to-pro')}</Text>
          </Pressable>
        )}
      </View>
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
      {description ? <Text style={[styles.description, { color: colors.muted }]}>{description}</Text> : null}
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
    borderRadius: 8,
    marginTop: 8,
  },
  upgradeText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
