import Colors from '../../constants/Colors';
import useColorScheme from '../../hooks/useColorScheme';
import { Chord, formatChord, Song } from '../../models/chords';

export interface ChartProps {
  song: Song;
  /** How to write each chord. Views have their own default. */
  renderChord?: (chord: Chord) => string;
  /** Height the view may fill without scrolling, when the screen knows it. */
  availableHeight?: number;
}

export const defaultRenderChord = formatChord;

export function useChartColors() {
  return Colors[useColorScheme()];
}

export function repeatLabel(repeat: number | undefined): string | undefined {
  return repeat && repeat > 1 ? `×${repeat}` : undefined;
}
