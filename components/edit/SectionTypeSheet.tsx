import { faCheck, faLock, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { sectionTone, sliceCorners, Spacing, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { predefinedSectionTypes, SongSections } from '../../models/enums';
import { sectionTranslationKey } from '../sectionNames';
import { Text } from '../Themed';
import { BottomSheet } from '../ui/BottomSheet';
import { IconButton } from '../ui/IconButton';
import { PrimaryButton } from '../ui/PrimaryButton';

interface TypeOption {
  key: string;
  label: string;
  selected: boolean;
  /** Colour swatch for predefined types. */
  swatch?: string;
  onPress: () => void;
}

/**
 * Every section type in one sheet. A section can have several types (e.g. Verse and Intro);
 * the first one sets its colour. "No type" clears them all, for songs such as hymns that are
 * one part played over and over. "New type" is Pro and keeps its upgrade behaviour.
 */
export function SectionTypeSheet({
  visible,
  labels,
  customName,
  customTypes,
  canCreateTypes,
  onToggleType,
  onToggleCustom,
  onClearTypes,
  onNewType,
  onClose,
}: {
  visible: boolean;
  labels: SongSections[];
  customName?: string;
  customTypes: string[];
  canCreateTypes: boolean;
  onToggleType: (type: SongSections) => void;
  onToggleCustom: (name: string) => void;
  onClearTypes: () => void;
  onNewType: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors, tones } = useTheme();
  const customNames = [...new Set([...customTypes, ...(customName ? [customName] : [])])];
  const options: TypeOption[] = [
    {
      key: 'none',
      label: t('section-type-none'),
      selected: labels.length === 0 && !customName,
      swatch: tones.neutral.fill,
      onPress: onClearTypes,
    },
    ...predefinedSectionTypes.map((type) => ({
      key: `type-${type}`,
      label: t(sectionTranslationKey(type)),
      selected: labels.includes(type),
      swatch: tones[sectionTone({ label: [type] })].fill,
      onPress: () => onToggleType(type),
    })),
    ...customNames.map((name) => ({
      key: `custom-${name}`,
      label: name,
      selected: customName === name,
      swatch: tones.neutral.fill,
      onPress: () => onToggleCustom(name),
    })),
  ];
  const count = options.length + 1;

  return (
    <BottomSheet visible={visible} onClose={onClose} testID="section-type-sheet">
      <View style={styles.header}>
        <Text style={[Type.songName, { color: colors.text }]}>{t('section-type')}</Text>
        <IconButton icon={faXmark} label={t('close')} onPress={onClose} background={colors.border} />
      </View>
      <Text style={[Type.meta, styles.hint, { color: colors.sheetLabel }]}>{t('section-type-hint')}</Text>
      <ScrollView contentContainerStyle={styles.grid}>
        {options.map((option, index) => (
          <Pressable
            key={option.key}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: option.selected }}
            onPress={option.onPress}
            style={[
              styles.option,
              sliceCorners(index, count, 2, 14),
              { backgroundColor: option.selected ? colors.accent : colors.border },
            ]}>
            <View style={[styles.swatch, { backgroundColor: option.swatch, borderColor: colors.surfaceRaised }]} />
            <Text style={[Type.button, styles.optionText, { color: option.selected ? colors.onAccent : colors.text }]}>
              {option.label}
            </Text>
            {option.selected ? <FontAwesomeIcon icon={faCheck} size={16} color={colors.onAccent} /> : null}
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={canCreateTypes ? t('new-section-type') : t('new-section-type-locked')}
          onPress={onNewType}
          style={[styles.option, sliceCorners(options.length, count, 2, 14), { backgroundColor: colors.border }]}>
          <FontAwesomeIcon icon={canCreateTypes ? faPlus : faLock} size={15} color={colors.sheetLabel} />
          <Text style={[Type.button, styles.optionText, { color: colors.sheetLabel }]}>{t('new-section-type')}</Text>
        </Pressable>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label={t('done')} onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screen,
  },
  hint: {
    paddingHorizontal: Spacing.screen,
    marginTop: 4,
    marginBottom: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sliceGap,
    paddingHorizontal: Spacing.screen,
  },
  option: {
    width: '49%',
    flexGrow: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  swatch: {
    width: 12,
    height: 24,
    borderRadius: 4,
    borderWidth: 1,
  },
  optionText: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: Spacing.screen,
    paddingTop: 16,
  },
});
