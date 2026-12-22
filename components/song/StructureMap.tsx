import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Fonts, sectionAbbreviation, sectionTone } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { Song } from '../../models/chords';
import { sectionName } from '../sectionNames';
import { Text } from '../Themed';
import { segmentWidths, structureSegments } from './layout';

const SIZES = {
  list: { height: 16, outer: 6, inner: 3 },
  full: { height: 36, outer: 14, inner: 3 },
} as const;

/**
 * The whole song in playing order, one coloured segment per section played.
 * Widths follow how long each part is. Display only: tapping does nothing.
 */
export function StructureMap({
  song,
  size,
  testID,
}: {
  song: Pick<Song, 'sections' | 'arrangement'>;
  size: 'list' | 'full';
  testID?: string;
}) {
  const { t } = useTranslation();
  const { tones } = useTheme();
  const [width, setWidth] = useState(0);
  const segments = structureSegments(song);
  const { height, outer, inner } = SIZES[size];
  const { widths, gap } = segmentWidths(
    segments.map((segment) => segment.weight),
    width,
  );
  const spoken = segments.map((segment) => sectionName(segment.section, song.sections, t)).join(', ');

  if (segments.length === 0) {
    return null;
  }

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('structure-label', { order: spoken })}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.strip, { height, gap }]}>
      {width > 0
        ? segments.map((segment, index) => {
          const tone = tones[sectionTone(segment.section)];
          const label = size === 'full' ? sectionAbbreviation(segment.section) : '';
          // Hide a label when its segment is too narrow for it.
          const showLabel = label.length > 0 && widths[index] >= label.length * 11 + 6;
          const first = index === 0;
          const last = index === segments.length - 1;
          return (
            <View
              key={segment.key}
              style={[
                styles.segment,
                {
                  width: widths[index],
                  backgroundColor: tone.fill,
                  borderTopLeftRadius: first ? outer : inner,
                  borderBottomLeftRadius: first ? outer : inner,
                  borderTopRightRadius: last ? outer : inner,
                  borderBottomRightRadius: last ? outer : inner,
                },
              ]}>
              {showLabel ? (
                <Text
                  maxFontSizeMultiplier={1.2}
                  numberOfLines={1}
                  style={[styles.label, { color: tone.text }]}>
                  {label}
                </Text>
              ) : null}
            </View>
          );
        })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignSelf: 'stretch',
  },
  segment: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  label: {
    fontFamily: Fonts.extraBold,
    fontSize: 15,
  },
});
