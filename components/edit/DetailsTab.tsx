import { faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Fonts, Radius, Spacing, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { ChordAccidental, ChordRoot, KeyMode } from '../../models/chords';
import { Text } from '../Themed';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SegmentedControl } from '../ui/SegmentedControl';
import { fieldStyles, TextField } from '../ui/TextField';
import { formatTimeSignature, SongDraft, tapTempo, TIME_SIGNATURES } from './editModel';

export const CHORD_ROOTS: ChordRoot[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
export type AccidentalChoice = ChordAccidental | 'natural';
export const ACCIDENTAL_CHOICES: AccidentalChoice[] = ['♭', 'natural', '♯'];
const KEY_MODES: KeyMode[] = ['major', 'minor'];
const DEFAULT_TEMPO = 120;

export function accidentalOptions(t: (key: string) => string) {
  return ACCIDENTAL_CHOICES.map((value) => ({
    value,
    label: value === 'natural' ? '♮' : value,
    accessibilityLabel: t(value === 'natural' ? 'accidental-natural' : value === '♭' ? 'accidental-flat' : 'accidental-sharp'),
  }));
}

export function DetailsTab({
  draft,
  onChange,
  problem,
}: {
  draft: SongDraft;
  onChange: (changes: Partial<SongDraft>) => void;
  problem?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const taps = useRef<number[]>([]);
  const tempo = Number.parseInt(draft.tempo, 10);
  const hasKey = draft.keyRoot !== null;

  function stepTempo(change: number) {
    const current = Number.isFinite(tempo) ? tempo : DEFAULT_TEMPO - change;
    onChange({ tempo: String(Math.max(1, Math.min(999, current + change))) });
  }

  function tap() {
    const result = tapTempo(taps.current, Date.now());
    taps.current = result.taps;
    if (result.bpm) {
      onChange({ tempo: String(result.bpm) });
    }
  }

  return (
    <View style={styles.tab}>
      {problem ? (
        <Text accessibilityRole="alert" style={[Type.label, { color: colors.accentText }]}>
          {problem}
        </Text>
      ) : null}
      <TextField
        label={t('song-title')}
        autoCapitalize="words"
        placeholder={t('song-title-placeholder')}
        returnKeyType="next"
        value={draft.name}
        onChangeText={(name) => onChange({ name })}
      />
      <TextField
        label={t('artist')}
        autoCapitalize="words"
        placeholder={t('artist-placeholder')}
        returnKeyType="next"
        value={draft.artist}
        onChangeText={(artist) => onChange({ artist })}
      />

      <View style={styles.group}>
        <Text style={[Type.label, { color: colors.textMuted }]}>{t('song-key-optional')}</Text>
        <SegmentedControl
          options={CHORD_ROOTS.map((root) => ({ value: root, label: root, accessibilityLabel: t('key-root', { root }) }))}
          selected={draft.keyRoot}
          columns={7}
          height={48}
          fontSize={20}
          // Tapping the selected root clears the key.
          onSelect={(root) => onChange({ keyRoot: draft.keyRoot === root ? null : root })}
        />
        <View style={styles.keyRow}>
          <SegmentedControl
            style={styles.accidentals}
            options={accidentalOptions(t).map((option) => ({ ...option, disabled: !hasKey }))}
            selected={hasKey ? draft.keyAccidental ?? 'natural' : null}
            columns={3}
            height={48}
            fontSize={22}
            onSelect={(value) =>
              onChange({ keyAccidental: value === 'natural' || value === draft.keyAccidental ? undefined : value })
            }
          />
          <SegmentedControl
            style={styles.modes}
            options={KEY_MODES.map((mode) => ({ value: mode, label: t(`key-mode-${mode}`), disabled: !hasKey }))}
            selected={hasKey ? draft.keyMode : null}
            columns={2}
            height={48}
            onSelect={(keyMode) => onChange({ keyMode })}
          />
        </View>
      </View>

      <View style={styles.group}>
        <Text style={[Type.label, { color: colors.textMuted }]}>{t('time-signature-optional')}</Text>
        <SegmentedControl
          options={TIME_SIGNATURES.map((item) => ({ value: formatTimeSignature(item), label: formatTimeSignature(item) }))}
          selected={draft.timeSignature}
          columns={7}
          height={48}
          fontSize={20}
          narrow
          onSelect={(value) => onChange({ timeSignature: draft.timeSignature === value ? null : value })}
        />
      </View>

      <View style={styles.group}>
        <Text style={[Type.label, { color: colors.textMuted }]}>{t('tempo-optional')}</Text>
        <View style={styles.tempoRow}>
          <View style={styles.tempoStepper}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('tempo-down')}
              onPress={() => stepTempo(-1)}
              style={[styles.tempoButton, styles.tempoStart, { backgroundColor: colors.surfaceRaised }]}>
              <FontAwesomeIcon icon={faMinus} size={18} color={colors.text} />
            </Pressable>
            <TextInput
              accessibilityLabel={t('tempo-optional')}
              keyboardType="number-pad"
              placeholder={t('tempo-placeholder')}
              placeholderTextColor={colors.textMuted}
              value={draft.tempo}
              onChangeText={(value) => onChange({ tempo: value.replace(/[^0-9]/g, '').slice(0, 3) })}
              style={[
                fieldStyles.input,
                styles.tempoInput,
                { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
              ]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('tempo-up')}
              onPress={() => stepTempo(1)}
              style={[styles.tempoButton, styles.tempoEnd, { backgroundColor: colors.surfaceRaised }]}>
              <FontAwesomeIcon icon={faPlus} size={18} color={colors.text} />
            </Pressable>
          </View>
          <PrimaryButton
            label={t('tap-tempo')}
            accessibilityLabel={t('tap-tempo-hint')}
            variant="raised"
            height={52}
            onPress={tap}
            style={styles.tap}
          />
        </View>
      </View>

      <TextField
        label={t('notes-optional')}
        multiline
        placeholder={t('song-notes-placeholder')}
        value={draft.notes}
        onChangeText={(notes) => onChange({ notes })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tab: {
    gap: 22,
  },
  group: {
    gap: 10,
  },
  keyRow: {
    flexDirection: 'row',
    gap: 12,
  },
  accidentals: {
    flex: 3,
  },
  modes: {
    flex: 4,
  },
  tempoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  tempoStepper: {
    flex: 5,
    flexDirection: 'row',
    gap: Spacing.sliceGap,
  },
  tempoButton: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tempoStart: {
    borderTopLeftRadius: Radius.control,
    borderBottomLeftRadius: Radius.control,
    borderTopRightRadius: Radius.slice,
    borderBottomRightRadius: Radius.slice,
  },
  tempoEnd: {
    borderTopRightRadius: Radius.control,
    borderBottomRightRadius: Radius.control,
    borderTopLeftRadius: Radius.slice,
    borderBottomLeftRadius: Radius.slice,
  },
  tempoInput: {
    flex: 1,
    minWidth: 60,
    textAlign: 'center',
    borderRadius: Radius.slice,
    fontFamily: Fonts.narrow,
    fontSize: 22,
  },
  tap: {
    flex: 3,
  },
});
