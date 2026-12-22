import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { sectionTitle } from '../sectionNames';
import { Text, View } from '../Themed';
import { ArrangementLine, ChartProps, defaultRenderChord, repeatLabel, useChartColors } from './chartShared';

/** Each unique section once, label on the left and its chords on the right. Built for quick glances. */
export function CompactView({ song, renderChord = defaultRenderChord }: ChartProps) {
  const { t } = useTranslation();
  const colors = useChartColors();
  const { width } = useWindowDimensions();
  const wide = width >= 600;

  return (
    <View testID="chart-compact">
      <ArrangementLine song={song} />
      {song.sections.map((section) => {
        const repeat = repeatLabel(section.repeat);
        return (
          <View key={section.id} style={[styles.row, { borderBottomColor: colors.border }]}>
            <Text
              numberOfLines={2}
              style={[styles.label, { width: wide ? 160 : 104, color: colors.accent }]}>
              {sectionTitle(section, t)}
            </Text>
            <View style={styles.body}>
              <View style={styles.chords}>
                {section.chords.map((chord, index) => (
                  <Text key={index} style={[styles.chord, wide && styles.chordWide, { color: colors.text }]}>
                    {renderChord(chord)}
                  </Text>
                ))}
                {repeat ? <Text style={[styles.repeat, { color: colors.muted }]}>{repeat}</Text> : null}
              </View>
              {section.notes ? (
                <Text style={[styles.notes, { color: colors.muted }]}>{section.notes}</Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    paddingTop: 4,
  },
  body: {
    flex: 1,
  },
  chords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 16,
    rowGap: 4,
  },
  chord: {
    fontSize: 20,
    fontWeight: '700',
  },
  chordWide: {
    fontSize: 24,
  },
  repeat: {
    fontSize: 14,
    fontWeight: '700',
  },
  notes: {
    marginTop: 4,
    fontSize: 13,
  },
});
