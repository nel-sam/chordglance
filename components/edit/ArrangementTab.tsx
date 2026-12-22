import { faGripLines, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, PanResponder, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Radius, sectionTone, sliceCorners, Spacing, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { ArrangementEntry } from '../../models/chords';
import { sectionTitle } from '../sectionNames';
import { StructureMap } from '../song/StructureMap';
import { Text } from '../Themed';
import { IconButton } from '../ui/IconButton';
import { PrimaryButton } from '../ui/PrimaryButton';
import { Stepper } from '../ui/Stepper';
import { draftToInput, MAX_PLAY_COUNT, SongDraft } from './editModel';

const ROW_GAP = 6;

/** Move one item of a list from one place to another. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * The order the sections are played in. The map at the top follows every change.
 * An empty arrangement still means "play the sections in order".
 */
export function ArrangementTab({
  draft,
  onChange,
  onDragStateChange,
}: {
  draft: SongDraft;
  onChange: (arrangement: ArrangementEntry[]) => void;
  /** Lets the screen stop scrolling while a row is dragged. */
  onDragStateChange: (dragging: boolean) => void;
}) {
  const { t } = useTranslation();
  // With large text there is no room for the name beside the controls, so they get their own line.
  const stacked = useWindowDimensions().fontScale > 1.25;
  const { colors, tones } = useTheme();
  const preview = draftToInput(draft);
  const sectionsById = new Map(draft.sections.map((section, index) => [section.id, { section, index }]));
  const entries = draft.arrangement.filter((entry) => sectionsById.has(entry.sectionId));

  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const offset = useRef(new Animated.Value(0)).current;
  const rowHeight = useRef(64);

  function nameOf(sectionId: string) {
    const found = sectionsById.get(sectionId)!;
    return sectionTitle(found.section, t) || t('section-number', { number: found.index + 1 });
  }

  function setEntries(next: ArrangementEntry[]) {
    onChange(next);
  }

  function changeRepeat(index: number, change: number) {
    setEntries(
      entries.map((entry, i) =>
        i === index ? { ...entry, repeat: Math.max(1, Math.min(MAX_PLAY_COUNT, (entry.repeat ?? 1) + change)) } : entry,
      ),
    );
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= entries.length || to === from) return;
    setEntries(moveItem(entries, from, to));
  }

  // Responders must survive re-renders during a drag, so they are cached and read the latest values from refs.
  const latest = useRef({ entries, move, onDragStateChange });
  latest.current = { entries, move, onDragStateChange };
  const responders = useRef(new Map<number, ReturnType<typeof PanResponder.create>>()).current;

  function dragHandlers(index: number) {
    let responder = responders.get(index);
    if (!responder) {
      const targetFor = (dy: number) =>
        Math.max(0, Math.min(latest.current.entries.length - 1, index + Math.round(dy / (rowHeight.current + ROW_GAP))));
      const end = () => {
        setDrag(null);
        offset.setValue(0);
        latest.current.onDragStateChange(false);
      };
      responder = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          offset.setValue(0);
          setDrag({ from: index, to: index });
          latest.current.onDragStateChange(true);
        },
        onPanResponderMove: (_, gesture) => {
          offset.setValue(gesture.dy);
          const to = targetFor(gesture.dy);
          setDrag((current) => (current && current.to !== to ? { from: index, to } : current));
        },
        onPanResponderRelease: (_, gesture) => {
          latest.current.move(index, targetFor(gesture.dy));
          end();
        },
        onPanResponderTerminate: end,
      });
      responders.set(index, responder);
    }
    return responder.panHandlers;
  }

  /** How far a row that is not being dragged moves aside for the dragged one. */
  function shiftFor(index: number): number {
    if (!drag || index === drag.from) return 0;
    const step = rowHeight.current + ROW_GAP;
    if (drag.from < index && index <= drag.to) return -step;
    if (drag.to <= index && index < drag.from) return step;
    return 0;
  }

  return (
    <View style={styles.tab}>
      <StructureMap song={preview} size="full" testID="arrangement-map" />
      <Text style={[Type.meta, { color: colors.textMuted }]}>{t('arrangement-hint')}</Text>

      <View style={styles.rows}>
        {entries.map((entry, index) => {
          const { section } = sectionsById.get(entry.sectionId)!;
          const tone = tones[sectionTone(section)];
          const name = nameOf(entry.sectionId);
          const dragging = drag?.from === index;
          return (
            <Animated.View
              key={`${entry.sectionId}-${index}`}
              onLayout={(event) => {
                rowHeight.current = event.nativeEvent.layout.height;
              }}
              style={[
                styles.row,
                {
                  backgroundColor: dragging ? colors.surfaceRaised : colors.surface,
                  zIndex: dragging ? 1 : 0,
                  transform: [{ translateY: dragging ? offset : shiftFor(index) }],
                },
              ]}>
              <View
                {...dragHandlers(index)}
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel={t('reorder-section', { section: name, position: index + 1, count: entries.length })}
                accessibilityActions={[
                  { name: 'moveUp', label: t('move-up') },
                  { name: 'moveDown', label: t('move-down') },
                  { name: 'increment', label: t('move-up') },
                  { name: 'decrement', label: t('move-down') },
                ]}
                onAccessibilityAction={(event) => {
                  const action = event.nativeEvent.actionName;
                  if (action === 'moveUp' || action === 'increment') move(index, index - 1);
                  if (action === 'moveDown' || action === 'decrement') move(index, index + 1);
                }}
                style={styles.handle}>
                <FontAwesomeIcon icon={faGripLines} size={18} color={colors.textMuted} />
              </View>
              <View style={[styles.swatch, { backgroundColor: tone.fill }]} />
              <Text style={[Type.songName, styles.name, { color: colors.text }]}>
                {name}
              </Text>
              <View style={[styles.rowControls, stacked && styles.rowControlsStacked]}>
                <Stepper
                  value={`×${entry.repeat ?? 1}`}
                  decreaseLabel={t('play-fewer-times')}
                  increaseLabel={t('play-more-times')}
                  canDecrease={(entry.repeat ?? 1) > 1}
                  canIncrease={(entry.repeat ?? 1) < MAX_PLAY_COUNT}
                  onDecrease={() => changeRepeat(index, -1)}
                  onIncrease={() => changeRepeat(index, 1)}
                />
                <IconButton
                  icon={faXmark}
                  label={t('remove-from-arrangement-named', { section: name })}
                  background="transparent"
                  color={colors.textMuted}
                  onPress={() => setEntries(entries.filter((_, i) => i !== index))}
                />
              </View>
            </Animated.View>
          );
        })}
      </View>

      <View style={styles.addGroup}>
        <Text style={[Type.label, { color: colors.textMuted }]}>{t('add-to-end')}</Text>
        <View style={styles.addButtons}>
          {draft.sections.map((section, index) => {
            const tone = tones[sectionTone(section)];
            const name = sectionTitle(section, t) || t('section-number', { number: index + 1 });
            return (
              <PrimaryButton
                key={section.key}
                label={name}
                icon={faPlus}
                accessibilityLabel={t('add-to-arrangement', { section: name })}
                fill={tone.fill}
                textColor={tone.text}
                onPress={() => setEntries([...entries, { sectionId: section.id }])}
                style={[styles.addButton, sliceCorners(index, draft.sections.length, 3, Radius.button)]}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tab: {
    gap: 16,
  },
  rows: {
    gap: ROW_GAP,
  },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    // With large text the name keeps its words whole and the controls move to a second line.
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 4,
    paddingRight: 6,
    borderRadius: Radius.card,
  },
  handle: {
    width: 44,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 12,
    height: 32,
    borderRadius: 4,
  },
  name: {
    flexGrow: 1,
    flexShrink: 1,
    marginLeft: 6,
  },
  rowControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
  rowControlsStacked: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  addGroup: {
    gap: 10,
    marginTop: 8,
  },
  addButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sliceGap,
  },
  addButton: {
    width: '32%',
    flexGrow: 1,
    paddingHorizontal: 8,
    gap: 8,
  },
});
