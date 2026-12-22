import { useTranslation } from 'react-i18next';

import { Song } from '../../models/chords';
import { NashvilleKeyMode, VISUALIZATIONS, VisualizationId } from '../../services/settingsService';
import { SegmentedControl } from '../ui/SegmentedControl';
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
  availableHeight,
}: {
  visualization: VisualizationId;
  /** The song as currently displayed (possibly transposed). */
  song: Song;
  /** The song in its original key, for Nashville numbers when set to use the original key. */
  originalSong: Song;
  nashvilleKeyMode: NashvilleKeyMode;
  /** Height between the view tabs and the transpose bar, for views that fit the screen. */
  availableHeight?: number;
}) {
  switch (visualization) {
  case 'table':
    return <TableView song={song} />;
  case 'jazz':
    return <JazzChartView song={song} />;
  case 'nashville':
    return (
      <NashvilleView
        song={nashvilleKeyMode === 'original' ? originalSong : song}
        keyMode={nashvilleKeyMode}
        availableHeight={availableHeight}
      />
    );
  case 'compact':
  default:
    return <CompactView song={song} availableHeight={availableHeight} />;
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
  return (
    <SegmentedControl
      variant="tab"
      options={VISUALIZATIONS.map((id) => ({ value: id, label: t(visualizationLabelKeys[id]) }))}
      selected={value}
      onSelect={onChange}
      height={44}
      fontSize={16}
    />
  );
}
