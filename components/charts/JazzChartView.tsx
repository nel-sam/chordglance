import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Fonts, sectionTone, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { Chord, getMeasures, SongSection } from '../../models/chords';
import { formatJazzChord } from '../../music/theory';
import { sectionName } from '../sectionNames';
import { Text } from '../Themed';
import { ChordText } from '../ui/ChordText';
import { ChartProps } from './chartShared';

const BAR_HEIGHT = 72;
const THIN = 2;
const THICK = 7;

/** Section letters: A…Z, then AA, AB… */
export function sectionLetter(index: number): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return index < letters.length ? letters[index] : letters[Math.floor(index / 26) - 1] + letters[index % 26];
}

/**
 * Bar-by-bar lead-sheet chart. Bar lines are drawn only where the song says where they are;
 * sections without bar information are shown as an unmeasured progression.
 * Repeating sections get real repeat signs; the others end with a double bar line.
 */
export function JazzChartView({ song, renderChord = formatJazzChord }: ChartProps) {
  const { t } = useTranslation();
  const { colors, tones } = useTheme();
  const { width } = useWindowDimensions();
  const barsPerRow = width >= 900 ? 8 : width >= 600 ? 6 : 4;

  return (
    <View testID="chart-jazz" style={styles.view}>
      {song.sections.map((section, index) => {
        const tone = tones[sectionTone(section)];
        return (
          <View key={section.id} style={styles.section}>
            <View style={styles.header}>
              <View style={[styles.letter, { backgroundColor: tone.fill }]}>
                <Text style={[styles.letterText, { color: tone.text }]}>{sectionLetter(index)}</Text>
              </View>
              <Text style={[Type.sectionName, styles.name, { color: colors.text }]}>{sectionName(section, song.sections, t)}</Text>
            </View>
            {section.notes ? <Text style={[styles.notes, { color: colors.textMuted }]}>{section.notes}</Text> : null}
            <SectionBars section={section} barsPerRow={barsPerRow} renderChord={renderChord} />
          </View>
        );
      })}
    </View>
  );
}

function RepeatSign({ side, color }: { side: 'start' | 'end'; color: string }) {
  const lines = [
    <View key="thick" style={[styles.line, { width: THICK, backgroundColor: color }]} />,
    <View key="thin" style={[styles.line, { width: THIN, backgroundColor: color }]} />,
    <View key="dots" style={styles.dots}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <View style={[styles.dot, { backgroundColor: color }]} />
    </View>,
  ];
  return (
    <View testID={`repeat-${side}`} style={styles.sign}>
      {side === 'start' ? lines : [...lines].reverse()}
    </View>
  );
}

function SectionBars({
  section,
  barsPerRow,
  renderChord,
}: {
  section: SongSection;
  barsPerRow: number;
  renderChord: (chord: Chord) => string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const bars = getMeasures(section);
  const repeat = section.repeat && section.repeat > 1 ? section.repeat : undefined;

  if (!bars) {
    const rows: Chord[][] = [];
    for (let start = 0; start < section.chords.length; start += barsPerRow) {
      rows.push(section.chords.slice(start, start + barsPerRow));
    }
    return (
      <View testID={`unmeasured-${section.id}`}>
        <Text style={[styles.unmeasuredLabel, { color: colors.textMuted }]}>
          {t('unmeasured')}
          {repeat ? `  ·  ×${repeat}` : ''}
        </Text>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.row}>
            {row.map((chord, index) => (
              <ChordText key={index} size={34} color={colors.text} align="left" containerStyle={styles.cell}>
                {renderChord(chord)}
              </ChordText>
            ))}
            {Array.from({ length: barsPerRow - row.length }, (_, index) => (
              <View key={`empty-${index}`} style={styles.cell} />
            ))}
          </View>
        ))}
      </View>
    );
  }

  const rows: Chord[][][] = [];
  for (let start = 0; start < bars.length; start += barsPerRow) {
    rows.push(bars.slice(start, start + barsPerRow));
  }

  return (
    <View>
      {rows.map((row, rowIndex) => {
        const isFirstRow = rowIndex === 0;
        const isLastRow = rowIndex === rows.length - 1;
        return (
          <View key={rowIndex} style={styles.row}>
            {isFirstRow && repeat ? <RepeatSign side="start" color={colors.accent} /> : null}
            {row.map((bar, barIndex) => {
              const opensRepeat = !!repeat && isFirstRow && barIndex === 0;
              return (
                <View key={barIndex} testID="bar" style={styles.bar}>
                  {opensRepeat ? null : <View style={[styles.line, { width: THIN, backgroundColor: colors.text }]} />}
                  {bar.map((chord, chordIndex) => (
                    <ChordText
                      key={chordIndex}
                      size={bar.length > 1 ? 28 : 34}
                      color={colors.text}
                      align="left"
                      padding={8}
                      containerStyle={{ flex: chord.beats ?? 1, paddingLeft: 8 }}>
                      {renderChord(chord)}
                    </ChordText>
                  ))}
                </View>
              );
            })}
            {/* Empty slots keep bars the same width on a short last row. */}
            {Array.from({ length: barsPerRow - row.length }, (_, index) => (
              <View key={`empty-${index}`} style={styles.bar} />
            ))}
            {!isLastRow ? (
              <View style={[styles.line, { width: THIN, backgroundColor: colors.text }]} />
            ) : repeat ? (
              <View style={styles.endRepeat}>
                {repeat > 2 ? (
                  <Text
                    accessibilityLabel={t('plays-times', { count: repeat })}
                    style={[styles.repeatCount, { color: colors.accentText }]}>
                    ×{repeat}
                  </Text>
                ) : null}
                <RepeatSign side="end" color={colors.accent} />
              </View>
            ) : (
              <View testID="double-bar" style={styles.sign}>
                <View style={[styles.line, { width: THIN, backgroundColor: colors.text }]} />
                <View style={[styles.line, { width: THIN, backgroundColor: colors.text }]} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  view: {
    gap: 14,
  },
  section: {
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  letter: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: 6,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterText: {
    fontFamily: Fonts.extraBold,
    fontSize: 17,
  },
  name: {
    flex: 1,
  },
  notes: {
    fontSize: 15,
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    height: BAR_HEIGHT,
    marginBottom: 6,
  },
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  cell: {
    flex: 1,
    paddingLeft: 2,
  },
  line: {
    alignSelf: 'stretch',
  },
  sign: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 3,
  },
  dots: {
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 3,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  endRepeat: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  repeatCount: {
    fontFamily: Fonts.narrow,
    fontSize: 16,
    alignSelf: 'flex-start',
    marginRight: 2,
  },
  unmeasuredLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
});
