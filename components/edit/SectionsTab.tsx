import {
  faChevronDown,
  faPen,
  faLink,
  faScissors,
  faPlus,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import {
  Fonts,
  Radius,
  sectionTone,
  sliceCorners,
  Spacing,
  Type,
} from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { formatChord } from '../../models/chords';
import { sectionTitle } from '../sectionNames';
import { ChordTiles, TileSelection } from '../song/ChordTiles';
import { Text } from '../Themed';
import { ChordText } from '../ui/ChordText';
import { IconButton } from '../ui/IconButton';
import { PrimaryButton } from '../ui/PrimaryButton';
import { Stepper } from '../ui/Stepper';
import { TextField } from '../ui/TextField';
import { draftTiles, MAX_PLAY_COUNT, SectionDraft } from './editModel';

const PREVIEW_COUNT = 4;

/**
 * One section open at a time. Tap a tile to select it, then Change, Split bar or Delete;
 * the dashed tile adds a chord. "Move to new section" starts at the selected tile: tap the last
 * tile of the run, then Move, and those bars become a section of their own.
 */
export function SectionsTab({
  sections,
  openKey,
  onOpen,
  selection,
  onSelect,
  onUpdate,
  onRemove,
  onAdd,
  onAddChord,
  onChangeChord,
  onSplitBar,
  onDeleteChord,
  onToggleBarLines,
  onEditType,
  onMoveToNewSection,
  canJoinNext,
  onJoinNext,
  problem,
}: {
  sections: SectionDraft[];
  openKey: number | null;
  onOpen: (key: number) => void;
  selection: TileSelection | null;
  onSelect: (selection: TileSelection | null) => void;
  onUpdate: (key: number, changes: Partial<SectionDraft>) => void;
  onRemove: (section: SectionDraft) => void;
  onAdd: () => void;
  onAddChord: () => void;
  onChangeChord: () => void;
  onSplitBar: () => void;
  onDeleteChord: () => void;
  onToggleBarLines: (key: number) => void;
  onEditType: (key: number) => void;
  /** Move tiles `from` to `to` (inclusive) of a section into a new section. */
  onMoveToNewSection: (key: number, from: number, to: number) => void;
  /** Whether a section can join the one after it without changing the song. */
  canJoinNext: (key: number) => boolean;
  onJoinNext: (key: number) => void;
  problem?: { message: string; sectionKey?: number };
}) {
  const { t } = useTranslation();
  const { colors, tones } = useTheme();
  // The run being chosen to move. It belongs to one section and ends when another opens.
  const [moving, setMoving] = useState<{ sectionKey: number; from: number; to: number } | null>(null);

  return (
    <View style={styles.tab}>
      {problem && problem.sectionKey === undefined ? (
        <Text
          accessibilityRole="alert"
          style={[Type.label, { color: colors.accentText }]}
        >
          {problem.message}
        </Text>
      ) : null}
      {sections.map((section, index) => {
        const tone = tones[sectionTone(section)];
        const name =
          sectionTitle(section, t) ||
          t('section-number', { number: index + 1 });
        const tiles = draftTiles(section);
        const names = tiles.map((tile) =>
          tile.map((chordIndex) => formatChord(section.chords[chordIndex])),
        );

        if (section.key !== openKey) {
          const preview = section.chords
            .slice(0, PREVIEW_COUNT)
            .map(formatChord);
          const extra = section.chords.length - preview.length;
          return (
            <Pressable
              key={section.key}
              accessibilityRole="button"
              accessibilityLabel={t('open-section', {
                section: name,
                chords: section.chords.map(formatChord).join(' '),
              })}
              accessibilityState={{ expanded: false }}
              onPress={() => onOpen(section.key)}
              style={[
                styles.card,
                styles.closed,
                { backgroundColor: colors.surface },
              ]}
            >
              <Text
                style={[
                  Type.songName,
                  styles.closedName,
                  { color: colors.text },
                ]}
              >
                {name}
              </Text>
              <View style={styles.preview}>
                {preview.map((chord, chordIndex) => (
                  <View
                    key={chordIndex}
                    style={[
                      styles.previewTile,
                      sliceCorners(
                        chordIndex,
                        preview.length,
                        preview.length,
                        12,
                      ),
                      { backgroundColor: tone.fill },
                    ]}
                  >
                    <ChordText size={20} color={tone.text} padding={3}>
                      {chord}
                    </ChordText>
                  </View>
                ))}
                {extra > 0 ? (
                  <Text style={[styles.more, { color: colors.textMuted }]}>
                    +{extra}
                  </Text>
                ) : null}
                {preview.length === 0 ? (
                  <Text style={[Type.meta, { color: colors.textMuted }]}>
                    {t('no-chords-yet')}
                  </Text>
                ) : null}
              </View>
              <FontAwesomeIcon
                icon={faChevronDown}
                size={18}
                color={colors.text}
              />
            </Pressable>
          );
        }

        const selectedTile = selection ? tiles[selection.tile] : undefined;
        const moveRange = moving?.sectionKey === section.key ? moving : null;
        const moveCount = moveRange ? Math.abs(moveRange.to - moveRange.from) + 1 : 0;
        const movesWhole = moveCount === tiles.length;
        const unit = section.barEnds ? 'bars' : 'chords';
        const canSplit =
          !!section.barEnds && !!selectedTile && selectedTile.length > 1;
        const sectionProblem =
          problem?.sectionKey === section.key ? problem.message : undefined;
        const actionStyle = { backgroundColor: colors.border };

        return (
          <View
            key={section.key}
            testID="open-section"
            style={[
              styles.card,
              styles.open,
              { backgroundColor: colors.surface },
            ]}
          >
            <View style={styles.openHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('change-section-type', {
                  section: sectionTitle(section, t) || t('section-type-none'),
                })}
                onPress={() => onEditType(section.key)}
                style={[styles.typeButton, { backgroundColor: tone.fill }]}
              >
                <Text
                  style={[Type.songName, styles.typeText, { color: tone.text }]}
                >
                  {name}
                </Text>
                <FontAwesomeIcon
                  icon={faChevronDown}
                  size={16}
                  color={tone.text}
                />
              </Pressable>
              <View style={styles.headerControls}>
                <Stepper
                  value={`×${section.repeat}`}
                  decreaseLabel={t('play-fewer-times')}
                  increaseLabel={t('play-more-times')}
                  canDecrease={section.repeat > 1}
                  canIncrease={section.repeat < MAX_PLAY_COUNT}
                  onDecrease={() =>
                    onUpdate(section.key, { repeat: section.repeat - 1 })
                  }
                  onIncrease={() =>
                    onUpdate(section.key, { repeat: section.repeat + 1 })
                  }
                />
                <IconButton
                  icon={faTrashCan}
                  label={t('remove-section')}
                  background="transparent"
                  color={colors.textMuted}
                  onPress={() => onRemove(section)}
                />
              </View>
            </View>

            {sectionProblem ? (
              <Text
                accessibilityRole="alert"
                style={[Type.label, { color: colors.accentText }]}
              >
                {sectionProblem}
              </Text>
            ) : null}

            <ChordTiles
              testID="edit-tiles"
              tiles={names}
              tone={tone}
              tileHeight={64}
              fontSize={34}
              outerRadius={16}
              selected={moveRange ? null : selection}
              range={moveRange}
              onPressChord={(next) =>
                moveRange
                  ? setMoving({ ...moveRange, to: next.tile })
                  : onSelect(
                    selection &&
                      selection.tile === next.tile &&
                      selection.chord === next.chord
                      ? null
                      : next,
                  )
              }
              chordLabel={(target, chord) =>
                t('chord-in-bar', { chord, bar: target.tile + 1 })
              }
              trailing={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('append-chord')}
                  onPress={onAddChord}
                  style={[styles.addTile, { borderColor: colors.textMuted }]}
                >
                  <FontAwesomeIcon
                    icon={faPlus}
                    size={24}
                    color={colors.text}
                  />
                </Pressable>
              }
            />

            {moveRange ? (
              <View style={styles.moving}>
                <Text accessibilityRole="alert" style={[Type.label, { color: colors.accentText }]}>
                  {movesWhole ? t('move-whole') : `${t(`move-hint-${unit}`)} ${t(`move-count-${unit}`, { count: moveCount })}`}
                </Text>
                <View style={styles.actions}>
                  <PrimaryButton
                    label={t('cancel')}
                    variant="raised"
                    fill={actionStyle.backgroundColor}
                    height={48}
                    singleLine
                    onPress={() => setMoving(null)}
                    style={[styles.action, sliceCorners(0, 2, 2, 16)]}
                  />
                  <PrimaryButton
                    label={t('move-confirm')}
                    height={48}
                    singleLine
                    disabled={movesWhole}
                    onPress={() => {
                      setMoving(null);
                      onMoveToNewSection(section.key, moveRange.from, moveRange.to);
                    }}
                    style={[styles.action, sliceCorners(1, 2, 2, 16)]}
                  />
                </View>
              </View>
            ) : (
              <>
                <View style={styles.actions}>
                  <PrimaryButton
                    label={t('change')}
                    icon={faPen}
                    variant="raised"
                    fill={actionStyle.backgroundColor}
                    height={48}
                    singleLine
                    disabled={!selection}
                    onPress={onChangeChord}
                    style={[styles.action, sliceCorners(0, 3, 3, 16)]}
                  />
                  <PrimaryButton
                    label={t('split-bar')}
                    variant="raised"
                    fill={actionStyle.backgroundColor}
                    height={48}
                    singleLine
                    disabled={!canSplit}
                    onPress={onSplitBar}
                    style={[styles.action, sliceCorners(1, 3, 3, 16)]}
                  />
                  <PrimaryButton
                    label={t('delete')}
                    icon={faTrashCan}
                    variant="raised"
                    fill={actionStyle.backgroundColor}
                    height={48}
                    singleLine
                    disabled={!selection}
                    onPress={onDeleteChord}
                    style={[styles.action, sliceCorners(2, 3, 3, 16)]}
                  />
                </View>
                <PrimaryButton
                  label={t('move-to-section')}
                  icon={faScissors}
                  variant="raised"
                  fill={actionStyle.backgroundColor}
                  height={48}
                  singleLine
                  disabled={!selection || tiles.length < 2}
                  onPress={() => {
                    if (!selection) return;
                    setMoving({ sectionKey: section.key, from: selection.tile, to: selection.tile });
                    onSelect(null);
                  }}
                />
                {index < sections.length - 1 ? (
                  <>
                    <PrimaryButton
                      label={t('join-next')}
                      icon={faLink}
                      variant="raised"
                      fill={actionStyle.backgroundColor}
                      height={48}
                      singleLine
                      disabled={!canJoinNext(section.key)}
                      onPress={() => onJoinNext(section.key)}
                    />
                    {canJoinNext(section.key) ? null : (
                      <Text style={[Type.label, { color: colors.textMuted }]}>
                        {t('join-next-blocked')}
                      </Text>
                    )}
                  </>
                ) : null}
              </>
            )}

            <View style={styles.switchRow}>
              <Text
                style={[
                  Type.songName,
                  styles.switchLabel,
                  { color: colors.text },
                ]}
              >
                {t('bar-lines')}
              </Text>
              <Switch
                accessibilityLabel={t('bar-lines')}
                value={section.barEnds !== null}
                onValueChange={() => onToggleBarLines(section.key)}
                trackColor={{ false: colors.border, true: colors.accent }}
                thumbColor={
                  section.barEnds !== null ? colors.onAccent : colors.textMuted
                }
                ios_backgroundColor={colors.border}
              />
            </View>

            <TextField
              label={t('section-notes-optional')}
              placeholder={t('section-notes-placeholder')}
              multiline
              background={colors.background}
              value={section.notes}
              onChangeText={(notes) => onUpdate(section.key, { notes })}
            />
          </View>
        );
      })}

      <PrimaryButton
        label={t('add-section')}
        icon={faPlus}
        variant="raised"
        fill={colors.surface}
        onPress={onAdd}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tab: {
    gap: 12,
  },
  card: {
    borderRadius: Radius.card,
  },
  closed: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  closedName: {
    flex: 1,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  previewTile: {
    width: 40,
    height: 38,
  },
  more: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    marginLeft: 4,
  },
  open: {
    padding: 14,
    gap: 14,
  },
  openHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  typeButton: {
    flexShrink: 1,
    maxWidth: '100%',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: Radius.control,
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
  typeText: {
    flexShrink: 1,
  },
  addTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: Radius.control,
  },
  moving: {
    gap: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sliceGap,
  },
  action: {
    flex: 1,
    paddingHorizontal: 6,
    gap: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  switchLabel: {
    flex: 1,
  },
});
