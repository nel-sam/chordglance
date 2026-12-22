import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Fonts, Radius, sectionTone } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { getArrangement, hasExplicitArrangement } from '../../models/chords';
import { sectionName } from '../sectionNames';
import { Text } from '../Themed';
import { ChartProps, defaultRenderChord, repeatLabel } from './chartShared';

/** Sections in a table: name, progression and, when known, how often it repeats. */
export function TableView({ song, renderChord = defaultRenderChord }: ChartProps) {
  const { t } = useTranslation();
  const { colors, tones } = useTheme();
  const { width } = useWindowDimensions();
  const sectionColumnWidth = width >= 600 ? 170 : 104;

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

  const header = { color: colors.textMuted };

  return (
    <View testID="chart-table" style={[styles.table, { backgroundColor: colors.surface }]}>
      <View style={[styles.row, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerCell, header, { width: sectionColumnWidth }]}>{t('table-section')}</Text>
        <Text style={[styles.headerCell, header, styles.progressionCell]}>{t('table-progression')}</Text>
        {showRepeats ? <Text style={[styles.headerCell, header, styles.repeatCell]}>{t('table-repeat')}</Text> : null}
      </View>
      {rows.map(({ key, section, playCount }, index) => {
        const tone = tones[sectionTone(section)];
        const repeats = [repeatLabel(playCount), section.repeat && section.repeat > 1 ? t('times-through', { count: section.repeat }) : undefined]
          .filter(Boolean)
          .join(' · ');
        return (
          <View
            key={key}
            style={[styles.row, { borderBottomColor: index === rows.length - 1 ? 'transparent' : colors.border }]}>
            <View style={{ width: sectionColumnWidth }}>
              <View style={[styles.sectionChip, { backgroundColor: tone.fill }]}>
                <Text style={[styles.sectionCell, { color: tone.text }]}>{sectionName(section, song.sections, t)}</Text>
              </View>
            </View>
            <View style={styles.progressionCell}>
              <Text style={[styles.progression, { color: colors.text }]}>
                {section.chords.map(renderChord).join('   ')}
              </Text>
              {section.notes ? (
                <Text style={[styles.notes, { color: colors.textMuted }]}>{section.notes}</Text>
              ) : null}
            </View>
            {showRepeats ? (
              <Text style={[styles.repeatCell, styles.repeatText, { color: colors.textMuted }]}>{repeats}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCell: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionChip: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sectionCell: {
    fontSize: 15,
    fontWeight: '700',
  },
  progressionCell: {
    flex: 1,
  },
  progression: {
    fontFamily: Fonts.narrow,
    fontSize: 22,
    lineHeight: 30,
  },
  notes: {
    marginTop: 4,
    fontSize: 15,
    lineHeight: 20,
  },
  repeatCell: {
    width: 68,
    textAlign: 'right',
  },
  repeatText: {
    fontSize: 15,
    fontWeight: '600',
    paddingTop: 4,
  },
});
