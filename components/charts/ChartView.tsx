import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { Song } from '../../models/chords';
import { NashvilleKeyMode, VISUALIZATIONS, VisualizationId } from '../../services/settingsService';
import { Text } from '../Themed';
import { useChartColors } from './chartShared';
import { CompactView } from './CompactView';
import { JazzChartView } from './JazzChartView';
import { NashvilleView } from './NashvilleView';
import { TableView } from './TableView';

export const visualizationLabelKeys: Record<VisualizationId, string> = {
  compact: 'view-compact',
  table: 'view-table',
  jazz: 'view-jazz',
  nashville: 'view-nashville',
};

/**
 * Picks the visualisation. Every view draws the same song model; only the layout and
 * chord notation differ.
 */
export function ChartView({
  visualization,
  song,
  originalSong,
  nashvilleKeyMode,
}: {
  visualization: VisualizationId;
  /** The song as currently displayed (possibly transposed). */
  song: Song;
  /** The song in its original key, for Nashville numbers when set to use the original key. */
  originalSong: Song;
  nashvilleKeyMode: NashvilleKeyMode;
}) {
  switch (visualization) {
  case 'table':
    return <TableView song={song} />;
  case 'jazz':
    return <JazzChartView song={song} />;
  case 'nashville':
    return (
      <NashvilleView song={nashvilleKeyMode === 'original' ? originalSong : song} keyMode={nashvilleKeyMode} />
    );
  case 'compact':
  default:
    return <CompactView song={song} />;
  }
}

export function VisualizationSwitcher({
  value,
  onChange,
}: {
  value: VisualizationId;
  onChange: (value: VisualizationId) => void;
}) {
  const { t } = useTranslation();
  const colors = useChartColors();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.switcher}>
      {VISUALIZATIONS.map((id) => {
        const selected = id === value;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(id)}
            style={[
              styles.option,
              {
                backgroundColor: selected ? colors.accent : colors.choiceSurface,
                borderColor: selected ? colors.accent : colors.border,
              },
            ]}>
            <Text style={[styles.optionText, { color: selected ? colors.accentForeground : colors.text }]}>
              {t(visualizationLabelKeys[id])}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  switcher: {
    gap: 8,
    paddingVertical: 2,
  },
  option: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 18,
  },
  optionText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
