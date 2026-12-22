import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { TFunction } from 'i18next';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ToneColors } from '../../constants/Colors';
import { Fonts, sliceCorners, Spacing, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { Chord, ChordAccidental, ChordExtension, ChordQuality, ChordRoot, formatChord } from '../../models/chords';
import { Text } from '../Themed';
import { BottomSheet } from '../ui/BottomSheet';
import { ChordText } from '../ui/ChordText';
import { IconButton } from '../ui/IconButton';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SegmentedControl } from '../ui/SegmentedControl';
import { accidentalOptions, CHORD_ROOTS } from './DetailsTab';

const QUALITIES: (ChordQuality | 'none')[] = ['none', 'min', 'maj', 'add', 'sus', 'dim', 'aug'];
const EXTENSIONS: (ChordExtension | 'none')[] = ['none', '2', '4', '♭5', '6', '7', '9', '11', '13'];
const BEATS = ['1', '2', '3', '4', '5', '6', '7', '8'];

export function getAllowedExtensions(quality?: ChordQuality): ChordExtension[] {
  switch (quality) {
  case 'sus':
    return ['2', '4'];
  case 'min':
    return ['6', '7', '9', '11', '13'];
  case 'maj':
    return ['7', '9', '11', '13'];
  case 'dim':
  case 'aug':
    return ['7'];
  default:
    return ['2', '4', '♭5', '6', '7', '9', '11', '13'];
  }
}

interface ChordDraft {
  root: ChordRoot | null;
  accidental?: ChordAccidental;
  quality?: ChordQuality;
  extension?: ChordExtension;
  bassRoot?: ChordRoot;
  bassAccidental?: ChordAccidental;
  beats?: number;
}

function toDraft(chord: Chord | undefined): ChordDraft {
  if (!chord) return { root: null };
  return {
    root: chord.root,
    accidental: chord.accidental,
    quality: chord.quality,
    extension: chord.extension,
    bassRoot: chord.bass?.root,
    bassAccidental: chord.bass?.accidental,
    beats: chord.beats,
  };
}

function fromDraft(draft: ChordDraft): Chord | undefined {
  if (!draft.root) return undefined;
  const chord: Chord = { root: draft.root };
  if (draft.accidental) chord.accidental = draft.accidental;
  if (draft.quality) chord.quality = draft.quality;
  if (draft.extension) chord.extension = draft.extension;
  if (draft.bassRoot) {
    chord.bass = { root: draft.bassRoot };
    if (draft.bassAccidental) chord.bass.accidental = draft.bassAccidental;
  }
  if (draft.beats) chord.beats = draft.beats;
  return chord;
}

/** "E minor 7", "B flat", "C over G": the chord read out in words. */
export function describeChord(chord: Chord, t: TFunction): string {
  const note = (root: string, accidental?: ChordAccidental) =>
    accidental ? `${root} ${t(accidental === '♭' ? 'accidental-flat' : 'accidental-sharp').toLowerCase()}` : root;
  const parts = [note(chord.root, chord.accidental)];
  if (chord.quality) parts.push(t(`chord-quality-${chord.quality}`));
  if (chord.extension) parts.push(chord.extension);
  let text = parts.join(' ');
  if (chord.bass) text += ` ${t('chord-over', { note: note(chord.bass.root, chord.bass.accidental) })}`;
  return text;
}

export type ChordPickerMode = { kind: 'add'; showSameBar: boolean; barLines: boolean } | { kind: 'change'; chord: Chord };

/**
 * Bottom sheet to build a chord: a large live preview, the chords already in the song,
 * then root, accidental, bass note, type, extension and length in beats.
 */
export function ChordPickerSheet({
  visible,
  mode,
  songChords,
  tone,
  onAdd,
  onUpdate,
  onClose,
}: {
  visible: boolean;
  mode: ChordPickerMode;
  songChords: Chord[];
  tone: ToneColors;
  onAdd: (chord: Chord, placement: 'same' | 'new') => void;
  onUpdate: (chord: Chord) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<ChordDraft>({ root: null });
  const [choosingBass, setChoosingBass] = useState(false);
  const chord = fromDraft(draft);
  const allowedExtensions = getAllowedExtensions(draft.quality);

  useEffect(() => {
    if (visible) {
      setDraft(toDraft(mode.kind === 'change' ? mode.chord : undefined));
      setChoosingBass(false);
    }
    // Start fresh each time the sheet opens; `mode` only matters at that moment.
  }, [visible]);

  function update(changes: Partial<ChordDraft>) {
    setDraft((current) => {
      const next = { ...current, ...changes };
      if (next.extension && !getAllowedExtensions(next.quality).includes(next.extension)) {
        next.extension = undefined;
      }
      return next;
    });
  }

  const labelStyle = [Type.label, { color: colors.sheetLabel }];
  const bassName = draft.bassRoot ? `${draft.bassRoot}${draft.bassAccidental ?? ''}` : t('bass-same');

  return (
    <BottomSheet visible={visible} onClose={onClose} testID="chord-picker">
      <View style={styles.header}>
        <View style={styles.preview}>
          <Text
            testID="chord-preview"
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1}
            style={[styles.previewChord, { color: colors.text }]}>
            {chord ? formatChord(chord) : '—'}
          </Text>
          {chord ? (
            <Text style={[Type.songName, styles.previewName, { color: colors.sheetLabel }]} numberOfLines={1}>
              {describeChord(chord, t)}
            </Text>
          ) : null}
        </View>
        <IconButton icon={faXmark} label={t('close')} onPress={onClose} background={colors.border} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {songChords.length > 0 ? (
          <View style={styles.group}>
            <Text style={labelStyle}>{t('already-in-song')}</Text>
            <View style={styles.songChords}>
              {songChords.map((item, index) => (
                <Pressable
                  key={formatChord(item)}
                  accessibilityRole="button"
                  accessibilityLabel={t('use-chord', { chord: formatChord(item) })}
                  onPress={() => setDraft({ ...toDraft(item), beats: draft.beats })}
                  style={[
                    styles.songChord,
                    sliceCorners(index, songChords.length, 5, 14),
                    { backgroundColor: tone.fill },
                  ]}>
                  <ChordText size={26} color={tone.text}>{formatChord(item)}</ChordText>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.group}>
          <Text style={labelStyle}>{t('chord-root')}</Text>
          <SegmentedControl
            options={CHORD_ROOTS.map((root) => ({ value: root, label: root }))}
            selected={draft.root}
            columns={7}
            fontSize={20}
            background={colors.border}
            onSelect={(root) => update({ root })}
          />
          <View style={styles.row}>
            <SegmentedControl
              style={styles.accidentals}
              options={accidentalOptions(t)}
              selected={draft.accidental ?? 'natural'}
              columns={3}
              fontSize={22}
              background={colors.border}
              onSelect={(value) => update({ accidental: value === 'natural' ? undefined : value })}
            />
            <PrimaryButton
              label={t('bass-note', { note: bassName })}
              accessibilityLabel={t('bass-note', { note: bassName })}
              variant="raised"
              fill={colors.border}
              height={48}
              onPress={() => setChoosingBass((value) => !value)}
              style={styles.bassButton}
            />
          </View>
          {choosingBass ? (
            <View style={styles.bass}>
              <SegmentedControl
                options={[
                  { value: 'same', label: t('bass-same') },
                  ...CHORD_ROOTS.map((root) => ({ value: root, label: root, accessibilityLabel: t('bass-root', { root }) })),
                ]}
                selected={draft.bassRoot ?? 'same'}
                columns={4}
                fontSize={18}
                background={colors.border}
                onSelect={(value) =>
                  update(value === 'same' ? { bassRoot: undefined, bassAccidental: undefined } : { bassRoot: value as ChordRoot })
                }
              />
              {draft.bassRoot ? (
                <SegmentedControl
                  options={accidentalOptions(t)}
                  selected={draft.bassAccidental ?? 'natural'}
                  columns={3}
                  fontSize={22}
                  background={colors.border}
                  onSelect={(value) => update({ bassAccidental: value === 'natural' ? undefined : value })}
                />
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.group}>
          <Text style={labelStyle}>{t('chord-type')}</Text>
          <SegmentedControl
            options={QUALITIES.map((quality) => ({
              value: quality,
              label: t(`chord-type-${quality}`),
            }))}
            selected={draft.quality ?? 'none'}
            columns={4}
            fontSize={18}
            background={colors.border}
            textStyle={styles.typeText}
            onSelect={(value) => update({ quality: value === 'none' ? undefined : value })}
          />
        </View>

        <View style={styles.group}>
          <Text style={labelStyle}>{t('chord-extension')}</Text>
          <SegmentedControl
            options={EXTENSIONS.map((extension) => ({
              value: extension,
              label: extension === 'none' ? t('chord-extension-none') : extension,
              disabled: extension !== 'none' && !allowedExtensions.includes(extension),
            }))}
            selected={draft.extension ?? 'none'}
            columns={5}
            fontSize={18}
            background={colors.border}
            textStyle={styles.typeText}
            onSelect={(value) => update({ extension: value === 'none' ? undefined : value })}
          />
        </View>

        <View style={styles.group}>
          <Text style={labelStyle}>{t('beats-optional')}</Text>
          <SegmentedControl
            options={BEATS.map((beats) => ({ value: beats, label: beats }))}
            selected={draft.beats ? String(draft.beats) : null}
            columns={8}
            fontSize={18}
            narrow
            background={colors.border}
            onSelect={(value) => update({ beats: draft.beats === Number(value) ? undefined : Number(value) })}
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {mode.kind === 'change' ? (
          <PrimaryButton label={t('update-chord')} disabled={!chord} onPress={() => chord && onUpdate(chord)} style={styles.flex} />
        ) : (
          <>
            {mode.showSameBar ? (
              <PrimaryButton
                label={t('same-bar')}
                variant="inverse"
                disabled={!chord}
                onPress={() => chord && onAdd(chord, 'same')}
                style={styles.sameBar}
              />
            ) : null}
            <PrimaryButton
              label={mode.barLines ? t('add-new-bar') : t('append-chord')}
              disabled={!chord}
              onPress={() => chord && onAdd(chord, 'new')}
              style={styles.newBar}
            />
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: Spacing.screen,
    marginBottom: 8,
  },
  preview: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 14,
  },
  previewChord: {
    fontFamily: Fonts.narrow,
    fontSize: 64,
    lineHeight: 72,
    maxWidth: '100%',
  },
  previewName: {
    flexShrink: 1,
  },
  scroll: {
    flexShrink: 1,
  },
  content: {
    paddingHorizontal: Spacing.screen,
    paddingBottom: 16,
    gap: 20,
  },
  group: {
    gap: 10,
  },
  songChords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sliceGap,
  },
  songChord: {
    width: '19%',
    flexGrow: 1,
    maxWidth: '20%',
    height: 48,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  accidentals: {
    flex: 3,
  },
  bassButton: {
    flex: 4,
    borderRadius: 14,
  },
  bass: {
    gap: 8,
  },
  typeText: {
    fontFamily: Fonts.semiBold,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: Spacing.screen,
    paddingTop: 12,
  },
  flex: {
    flex: 1,
  },
  sameBar: {
    flex: 2,
  },
  newBar: {
    flex: 3,
  },
});
