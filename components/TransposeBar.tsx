import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { faMinus, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Fonts, sliceCorners, Spacing, Type } from '../constants/theme';
import useTheme from '../hooks/useTheme';
import { SongKey } from '../models/chords';
import { formatKey, keysForMode, mod, sameNote, semitonesBetween, transposeKey } from '../music/theory';
import { Text } from './Themed';
import { BottomSheet } from './ui/BottomSheet';
import { IconButton } from './ui/IconButton';

/** Signed display of a shift, -5…+6. */
export function formatShift(semitones: number): string {
  const shift = mod(semitones + 5, 12) - 5;
  if (shift === 0) return '0';
  return shift > 0 ? `+${shift}` : `−${-shift}`;
}

const OUTER = 20;
const INNER = 4;

/**
 * Transposition controls, available to everyone. The song itself is never changed: the screen keeps the shift
 * and draws a transposed copy.
 */
export function TransposeBar({
  originalKey,
  semitones,
  onChange,
}: {
  originalKey?: SongKey;
  semitones: number;
  onChange: (semitones: number) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [pickingKey, setPickingKey] = useState(false);
  const shifted = mod(semitones, 12) !== 0;
  const currentKey = originalKey ? transposeKey(originalKey, semitones) : undefined;

  return (
    <View style={styles.bar}>
      <StepButton
        label={t('transpose-down')}
        icon={faMinus}
        onPress={() => onChange(semitones - 1)}
        corners={{ borderTopLeftRadius: OUTER, borderBottomLeftRadius: OUTER, borderTopRightRadius: INNER, borderBottomRightRadius: INNER }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('choose-key')}
        accessibilityState={{ disabled: !originalKey }}
        disabled={!originalKey}
        onPress={() => setPickingKey(true)}
        style={[styles.keyButton, { backgroundColor: colors.surfaceRaised }]}>
        <Text style={[styles.keyText, { color: colors.text }]} numberOfLines={1}>
          {currentKey ? t('key-label', { key: formatKey(currentKey) }) : t('transpose-shift', { shift: formatShift(semitones) })}
        </Text>
        <Text style={[styles.originalText, { color: colors.textMuted }]} numberOfLines={1}>
          {originalKey ? t('original-key', { key: formatKey(originalKey) }) : t('no-key-set')}
          {shifted && currentKey ? `  ·  ${formatShift(semitones)}` : ''}
        </Text>
      </Pressable>
      <StepButton
        label={t('transpose-up')}
        icon={faPlus}
        onPress={() => onChange(semitones + 1)}
        corners={{ borderTopLeftRadius: INNER, borderBottomLeftRadius: INNER, borderTopRightRadius: OUTER, borderBottomRightRadius: OUTER }}
      />

      {originalKey ? (
        <KeyPicker
          visible={pickingKey}
          originalKey={originalKey}
          currentKey={currentKey!}
          onSelect={(key) => {
            onChange(semitonesBetween(originalKey, key));
            setPickingKey(false);
          }}
          onClose={() => setPickingKey(false)}
        />
      ) : null}
    </View>
  );
}

function StepButton({
  label,
  icon,
  onPress,
  corners,
}: {
  label: string;
  icon: typeof faPlus;
  onPress: () => void;
  corners: object;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.step, corners, { backgroundColor: colors.surfaceRaised, opacity: pressed ? 0.7 : 1 }]}>
      <FontAwesomeIcon icon={icon} size={20} color={colors.accentText} />
    </Pressable>
  );
}

function KeyPicker({
  visible,
  originalKey,
  currentKey,
  onSelect,
  onClose,
}: {
  visible: boolean;
  originalKey: SongKey;
  currentKey: SongKey;
  onSelect: (key: SongKey) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const keys = keysForMode(originalKey.mode);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.sheetHeader}>
        <Text style={[Type.songName, { color: colors.text }]}>{t('choose-key')}</Text>
        <IconButton icon={faXmark} label={t('close')} onPress={onClose} background={colors.border} />
      </View>
      <ScrollView contentContainerStyle={styles.keyGrid}>
        {keys.map((key, index) => {
          const selected = sameNote(key, currentKey);
          const isOriginal = sameNote(key, transposeKey(originalKey, 0));
          return (
            <Pressable
              key={formatKey(key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelect(key)}
              style={[
                styles.keyChoice,
                sliceCorners(index, keys.length, 4, 14),
                { backgroundColor: selected ? colors.accent : colors.border },
              ]}>
              <Text style={[styles.keyChoiceText, { color: selected ? colors.onAccent : colors.text }]}>{formatKey(key)}</Text>
              {isOriginal ? (
                <Text style={[styles.keyChoiceNote, { color: selected ? colors.onAccent : colors.sheetLabel }]}>
                  {t('original')}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.sliceGap,
    minHeight: 60,
  },
  step: {
    width: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: INNER,
  },
  keyText: {
    fontFamily: Fonts.bold,
    fontSize: 19,
  },
  originalText: {
    fontSize: 15,
    marginTop: 1,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  keyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sliceGap,
    paddingHorizontal: 16,
  },
  keyChoice: {
    width: '24%',
    flexGrow: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyChoiceText: {
    fontFamily: Fonts.narrow,
    fontSize: 22,
  },
  keyChoiceNote: {
    fontSize: 12,
    fontWeight: '600',
  },
});
