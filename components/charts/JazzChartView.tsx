import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { Chord, getMeasures, SongSection } from '../../models/chords';
import { formatJazzChord } from '../../music/theory';
import { sectionTitle } from '../sectionNames';
import { Text, View } from '../Themed';
import { ArrangementLine, ChartProps, repeatLabel, useChartColors } from './chartShared';

/**
 * Bar-by-bar lead-sheet chart. Bar lines are drawn only where the song says where they are;
 * sections without bar information are shown as a labelled, unmeasured progression.
 */
export function JazzChartView({ song, renderChord = formatJazzChord }: ChartProps) {
  const { t } = useTranslation();
  const colors = useChartColors();
  const { width } = useWindowDimensions();
  const barsPerRow = width >= 900 ? 8 : width >= 600 ? 6 : 4;

  return (
    <View testID="chart-jazz">
      <ArrangementLine song={song} />
      {song.timeSignature ? (
        <Text style={[styles.meter, { color: colors.muted }]}>
          {song.timeSignature.beats}/{song.timeSignature.unit}
        </Text>
      ) : null}
      {song.sections.map((section) => (
        <View key={section.id} style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.accent }]}>{sectionTitle(section, t)}</Text>
            {section.notes ? (
              <Text style={[styles.sectionNotes, { color: colors.muted }]}>{section.notes}</Text>
            ) : null}
          </View>
          <SectionBars section={section} barsPerRow={barsPerRow} renderChord={renderChord} />
        </View>
      ))}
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
  const colors = useChartColors();
  const bars = getMeasures(section);
  const repeat = repeatLabel(section.repeat);

  if (!bars) {
    return (
      <View
        testID={`unmeasured-${section.id}`}
        style={[styles.unmeasured, { borderColor: colors.border }]}>
        <Text style={[styles.unmeasuredLabel, { color: colors.muted }]}>{t('unmeasured')}</Text>
        <View style={styles.unmeasuredChords}>
          {section.chords.map((chord, index) => (
            <Text key={index} style={[styles.chord, { color: colors.text }]}>{renderChord(chord)}</Text>
          ))}
          {repeat ? <Text style={[styles.repeatCount, { color: colors.muted }]}>{repeat}</Text> : null}
        </View>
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
          <View key={rowIndex} style={styles.barRow}>
            {row.map((bar, barIndex) => {
              const opensRepeat = !!repeat && isFirstRow && barIndex === 0;
              const closesRepeat = !!repeat && isLastRow && barIndex === row.length - 1;
              return (
                <View
                  key={barIndex}
                  testID="bar"
                  style={[
                    styles.bar,
                    {
                      borderLeftColor: colors.text,
                      borderLeftWidth: opensRepeat ? 3 : StyleSheet.hairlineWidth * 2,
                    },
                  ]}>
                  {opensRepeat ? <Text style={[styles.repeatSign, { color: colors.text }]}>:</Text> : null}
                  {bar.map((chord, chordIndex) => (
                    <Text
                      key={chordIndex}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[styles.chord, styles.barChord, { flex: chord.beats ?? 1, color: colors.text }]}>
                      {renderChord(chord)}
                    </Text>
                  ))}
                  {closesRepeat ? <Text style={[styles.repeatSign, { color: colors.text }]}>:</Text> : null}
                </View>
              );
            })}
            {/* Empty slots keep bars the same width on a short last row. */}
            {Array.from({ length: barsPerRow - row.length }, (_, index) => (
              <View key={`empty-${index}`} style={styles.emptyBar} />
            ))}
            <View
              style={[
                styles.endLine,
                {
                  backgroundColor: colors.text,
                  width: isLastRow ? 3 : StyleSheet.hairlineWidth * 2,
                },
              ]}
            />
          </View>
        );
      })}
      {repeat ? (
        <Text style={[styles.repeatCount, styles.repeatUnder, { color: colors.muted }]}>{repeat}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  meter: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
  },
  section: {
    marginBottom: 22,
  },
  sectionHeader: {
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  sectionNotes: {
    fontSize: 13,
    marginTop: 2,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 52,
    marginBottom: 6,
  },
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  emptyBar: {
    flex: 1,
  },
  endLine: {
    alignSelf: 'stretch',
  },
  chord: {
    fontSize: 18,
    fontWeight: '700',
  },
  barChord: {
    textAlign: 'left',
  },
  repeatSign: {
    fontSize: 20,
    fontWeight: '900',
    marginHorizontal: 2,
  },
  repeatCount: {
    fontSize: 14,
    fontWeight: '700',
  },
  repeatUnder: {
    alignSelf: 'flex-end',
  },
  unmeasured: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 10,
  },
  unmeasuredLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  unmeasuredChords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 16,
    rowGap: 4,
  },
});
