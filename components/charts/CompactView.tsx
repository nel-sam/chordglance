import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { sectionTone, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { sectionName } from '../sectionNames';
import { ChordTiles } from '../song/ChordTiles';
import { COMPACT, compactLayout, sectionTiles } from '../song/layout';
import { Text } from '../Themed';
import { ChartProps, defaultRenderChord, repeatLabel } from './chartShared';

/**
 * Each section once, as big chord tiles sized so the whole song fits on one screen.
 * It scrolls only when the song does not fit even at the smallest tile size.
 */
export function CompactView({ song, renderChord = defaultRenderChord, availableHeight }: ChartProps) {
  const { t } = useTranslation();
  const { colors, tones } = useTheme();
  const { fontScale } = useWindowDimensions();
  const sections = song.sections.map((section) => ({
    section,
    tiles: sectionTiles(section).map((bar) => bar.map(renderChord)),
  }));
  const layout = compactLayout(
    sections.map(({ section, tiles }) => ({ tiles: tiles.length, hasNotes: !!section.notes })),
    availableHeight ?? 600,
    fontScale,
  );

  return (
    <View testID="chart-compact" style={styles.view}>
      {sections.map(({ section, tiles }, index) => {
        const repeat = repeatLabel(section.repeat);
        return (
          <View key={section.id} style={styles.section}>
            <View style={styles.header}>
              <Text style={[Type.sectionName, styles.name, { color: colors.text }]} numberOfLines={1}>
                {sectionName(section, song.sections, t)}
              </Text>
              {repeat ? (
                <Text
                  accessibilityLabel={t('plays-times', { count: section.repeat })}
                  style={[Type.sectionName, { color: colors.textMuted }]}>
                  {repeat}
                </Text>
              ) : null}
            </View>
            {section.notes ? (
              <Text style={[styles.notes, { color: colors.textMuted }]}>{section.notes}</Text>
            ) : null}
            <ChordTiles
              tiles={tiles}
              tone={tones[sectionTone(section)]}
              columns={layout.columns[index]}
              tileHeight={layout.tileHeight}
              fontSize={layout.fontSize}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  view: {
    gap: COMPACT.sectionGap,
  },
  section: {
    gap: COMPACT.nameGap,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  name: {
    flex: 1,
  },
  notes: {
    fontSize: 15,
    lineHeight: COMPACT.noteLineHeight,
    paddingHorizontal: 2,
  },
});
