import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { faMinus, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet } from 'react-native';

import Colors from '../constants/Colors';
import useColorScheme from '../hooks/useColorScheme';
import { SongKey } from '../models/chords';
import { formatKey, keysForMode, mod, sameNote, semitonesBetween, transposeKey } from '../music/theory';
import { Text, View } from './Themed';

/** Signed display of a shift, -5…+6. */
export function formatShift(semitones: number): string {
  const shift = mod(semitones + 5, 12) - 5;
  if (shift === 0) return '0';
  return shift > 0 ? `+${shift}` : `−${-shift}`;
}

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
  const colors = Colors[useColorScheme()];
  const [pickingKey, setPickingKey] = useState(false);
  const shifted = mod(semitones, 12) !== 0;
  const currentKey = originalKey ? transposeKey(originalKey, semitones) : undefined;

  return (
    <View style={[styles.bar, { borderColor: colors.border }]}>
      <StepButton label={t('transpose-down')} icon={faMinus} onPress={() => onChange(semitones - 1)} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('choose-key')}
        disabled={!originalKey}
        onPress={() => setPickingKey(true)}
        style={styles.keyButton}>
        <Text style={[styles.keyText, { color: colors.text }]}>
          {currentKey ? t('key-label', { key: formatKey(currentKey) }) : t('transpose-shift', { shift: formatShift(semitones) })}
        </Text>
        <Text style={[styles.originalText, { color: colors.muted }]}>
          {originalKey
            ? t('original-key', { key: formatKey(originalKey) })
            : t('no-key-set')}
          {shifted && currentKey ? `  ·  ${formatShift(semitones)}` : ''}
        </Text>
      </Pressable>
      <StepButton label={t('transpose-up')} icon={faPlus} onPress={() => onChange(semitones + 1)} />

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

function StepButton({ label, icon, onPress }: { label: string; icon: typeof faPlus; onPress: () => void }) {
  const colors = Colors[useColorScheme()];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.step, { borderColor: colors.border }]}>
      <FontAwesomeIcon icon={icon} size={14} color={colors.accent} />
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
  const colors = Colors[useColorScheme()];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: colors.scrim }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={[styles.sheet, { borderColor: colors.border }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{t('choose-key')}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={onClose} style={styles.step}>
              <FontAwesomeIcon icon={faXmark} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.keyGrid}>
            {keysForMode(originalKey.mode).map((key) => {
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
                    {
                      backgroundColor: selected ? colors.accent : colors.choiceSurface,
                      borderColor: selected ? colors.accent : colors.border,
                    },
                  ]}>
                  <Text style={[styles.keyChoiceText, { color: selected ? colors.accentForeground : colors.text }]}>
                    {formatKey(key)}
                  </Text>
                  {isOriginal ? (
                    <Text style={[styles.keyChoiceNote, { color: selected ? colors.accentForeground : colors.muted }]}>
                      {t('original')}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
  },
  step: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
  },
  keyButton: {
    flex: 1,
    alignItems: 'center',
  },
  keyText: {
    fontSize: 16,
    fontWeight: '700',
  },
  originalText: {
    fontSize: 12,
    marginTop: 2,
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 420,
    maxHeight: '80%',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  keyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  keyChoice: {
    width: 76,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 10,
  },
  keyChoiceText: {
    fontSize: 17,
    fontWeight: '700',
  },
  keyChoiceNote: {
    fontSize: 10,
    fontWeight: '600',
  },
});
