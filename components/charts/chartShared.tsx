import { useTranslation } from 'react-i18next';
import { StyleSheet, TextStyle } from 'react-native';

import Colors from '../../constants/Colors';
import useColorScheme from '../../hooks/useColorScheme';
import { Chord, formatChord, getArrangement, hasExplicitArrangement, Song } from '../../models/chords';
import { sectionTitle } from '../sectionNames';
import { Text } from '../Themed';

export interface ChartProps {
  song: Song;
  /** How to write each chord. Views have their own default. */
  renderChord?: (chord: Chord) => string;
}

export const defaultRenderChord = formatChord;

export function useChartColors() {
  return Colors[useColorScheme()];
}

export function repeatLabel(repeat: number | undefined): string | undefined {
  return repeat && repeat > 1 ? `×${repeat}` : undefined;
}

/** "Intro → Verse ×2 → Chorus", shown when the song has an arrangement. */
export function ArrangementLine({ song, style }: { song: Song; style?: TextStyle }) {
  const { t } = useTranslation();
  const colors = useChartColors();
  if (!hasExplicitArrangement(song)) {
    return null;
  }

  const sectionsById = new Map(song.sections.map((section) => [section.id, section]));
  const parts = getArrangement(song).map((entry) => {
    const section = sectionsById.get(entry.sectionId);
    const name = section ? sectionTitle(section, t) : '';
    const repeat = repeatLabel(entry.repeat);
    return repeat ? `${name} ${repeat}` : name;
  });

  return (
    <Text accessibilityLabel={`${t('arrangement')}: ${parts.join(', ')}`} style={[styles.arrangement, { color: colors.muted }, style]}>
      <Text style={[styles.arrangementLabel, { color: colors.accent }]}>{t('arrangement')}  </Text>
      {parts.join('  →  ')}
    </Text>
  );
}

const styles = StyleSheet.create({
  arrangement: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  arrangementLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
});
