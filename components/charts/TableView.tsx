import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { getArrangement, hasExplicitArrangement } from '../../models/chords';
import { sectionTitle } from '../sectionNames';
import { Text, View } from '../Themed';
import { ChartProps, defaultRenderChord, repeatLabel, useChartColors } from './chartShared';

/** Sections in a table: name, progression and, when known, how often it repeats. */
export function TableView({ song, renderChord = defaultRenderChord }: ChartProps) {
  const { t } = useTranslation();
  const colors = useChartColors();
  const { width } = useWindowDimensions();
  const sectionColumnWidth = width >= 600 ? 170 : 96;

  // With an arrangement, list sections in playing order; otherwise once each.
  const sectionsById = new Map(song.sections.map((section) => [section.id, section]));
  const rows = hasExplicitArrangement(song)
    ? getArrangement(song).map((entry, index) => ({
      key: `${entry.sectionId}-${index}`,
      section: sectionsById.get(entry.sectionId)!,
      playCount: entry.repeat,
    }))
    : song.sections.map((section) => ({ key: section.id, section, playCount: undefined }));
  const showRepeats = rows.some((row) => (row.playCount ?? 1) > 1 || (row.section.repeat ?? 1) > 1);

  const header = { color: colors.muted };
  const cellBorder = { borderBottomColor: colors.border };

  return (
    <View testID="chart-table" style={[styles.table, { borderColor: colors.border }]}>
      <View style={[styles.row, cellBorder, { backgroundColor: colors.noteSurface }]}>
        <Text style={[styles.headerCell, header, { width: sectionColumnWidth }]}>{t('table-section')}</Text>
        <Text style={[styles.headerCell, header, styles.progressionCell]}>{t('table-progression')}</Text>
        {showRepeats ? <Text style={[styles.headerCell, header, styles.repeatCell]}>{t('table-repeat')}</Text> : null}
      </View>
      {rows.map(({ key, section, playCount }) => {
        const repeats = [repeatLabel(playCount), section.repeat && section.repeat > 1 ? t('times-through', { count: section.repeat }) : undefined]
          .filter(Boolean)
          .join(' · ');
        return (
          <View key={key} style={[styles.row, cellBorder]}>
            <Text style={[styles.sectionCell, { width: sectionColumnWidth, color: colors.accent }]}>
              {sectionTitle(section, t)}
            </Text>
            <View style={styles.progressionCell}>
              <Text style={[styles.progression, { color: colors.text }]}>
                {section.chords.map(renderChord).join('   ')}
              </Text>
              {section.notes ? (
                <Text style={[styles.notes, { color: colors.muted }]}>{section.notes}</Text>
              ) : null}
            </View>
            {showRepeats ? (
              <Text style={[styles.repeatCell, styles.repeatText, { color: colors.muted }]}>{repeats}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCell: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  sectionCell: {
    fontSize: 13,
    fontWeight: '700',
    paddingTop: 2,
  },
  progressionCell: {
    flex: 1,
  },
  progression: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 26,
  },
  notes: {
    marginTop: 4,
    fontSize: 13,
  },
  repeatCell: {
    width: 64,
    textAlign: 'right',
  },
  repeatText: {
    fontSize: 13,
    fontWeight: '600',
    paddingTop: 3,
  },
});
