import { ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ToneColors } from '../../constants/Colors';
import { sliceCorners, Spacing } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { ChordText } from '../ui/ChordText';

export interface TileSelection {
  tile: number;
  chord: number;
}

/**
 * Chord tiles in a sliced grid: one tile per bar, chords that share a bar side by side.
 * Pass `onPressChord` to make tiles selectable (the edit screen); otherwise they are display only.
 */
export function ChordTiles({
  tiles,
  tone,
  columns = 4,
  tileHeight,
  fontSize,
  outerRadius = 18,
  selected,
  range,
  onPressChord,
  chordLabel,
  trailing,
  testID,
}: {
  /** Chord names, one array per tile. */
  tiles: string[][];
  tone: ToneColors;
  columns?: number;
  tileHeight: number;
  fontSize: number;
  outerRadius?: number;
  selected?: TileSelection | null;
  /** A run of whole tiles shown as selected, such as bars about to move to another section. */
  range?: { from: number; to: number } | null;
  onPressChord?: (selection: TileSelection) => void;
  /** Accessibility label for a chord, e.g. "G, bar 2". */
  chordLabel?: (selection: TileSelection, name: string) => string;
  /** Extra tile after the last one, such as the dashed + button. */
  trailing?: ReactNode;
  testID?: string;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  // Before the first layout pass, a percentage keeps the grid close to its final shape.
  const tileWidth: number | `${number}%` =
    width > 0 ? (width - Spacing.tileGap * (columns - 1)) / columns : `${Math.floor(100 / columns) - 2}%`;
  const slots: (string[] | 'trailing')[] = trailing ? [...tiles, 'trailing'] : tiles;

  return (
    <View
      testID={testID}
      style={styles.grid}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {slots.map((slot, index) => {
        if (slot === 'trailing') {
          return (
            <View key="trailing" style={{ width: tileWidth, height: tileHeight }}>
              {trailing}
            </View>
          );
        }
        const shared = slot.length > 1;
        const inRange = !!range && index >= Math.min(range.from, range.to) && index <= Math.max(range.from, range.to);
        const isSelectedTile = selected?.tile === index || inRange;
        return (
          <View
            key={index}
            testID="chord-tile"
            style={[
              styles.tile,
              sliceCorners(index, tiles.length, columns, outerRadius),
              {
                width: tileWidth,
                height: tileHeight,
                backgroundColor: tone.fill,
              },
              isSelectedTile ? { borderWidth: 3, borderColor: colors.text } : null,
            ]}>
            {slot.map((name, chordIndex) => {
              const size = shared ? Math.round(fontSize * 0.8) : fontSize;
              const selection = { tile: index, chord: chordIndex };
              const content = <ChordText size={size} color={tone.text} padding={shared ? 3 : 6}>{name}</ChordText>;
              if (!onPressChord) {
                return (
                  <View key={chordIndex} style={styles.chord}>
                    {content}
                  </View>
                );
              }
              const isSelected = inRange || (isSelectedTile && (selected?.chord === chordIndex || !shared));
              return (
                <Pressable
                  key={chordIndex}
                  accessibilityRole="button"
                  accessibilityLabel={chordLabel ? chordLabel(selection, name) : name}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => onPressChord(selection)}
                  style={[
                    styles.chord,
                    shared && isSelectedTile && selected?.chord === chordIndex
                      ? { backgroundColor: colors.text + '33', borderRadius: 6 }
                      : null,
                  ]}>
                  {content}
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.tileGap,
    alignSelf: 'stretch',
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'stretch',
    overflow: 'hidden',
  },
  chord: {
    flex: 1,
  },
});
