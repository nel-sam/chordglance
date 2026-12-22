import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Song } from '../../models/chords';
import { formatKey, toNashville } from '../../music/theory';
import { NashvilleKeyMode } from '../../services/settingsService';
import { Text, View } from '../Themed';
import { useChartColors } from './chartShared';
import { CompactView } from './CompactView';

/**
 * Chords as scale degrees of the song's key, laid out like the compact view.
 * `song` is the original or the transposed song, depending on the user's Nashville key setting.
 */
export function NashvilleView({ song, keyMode }: { song: Song; keyMode: NashvilleKeyMode }) {
  const { t } = useTranslation();
  const colors = useChartColors();
  const key = song.originalKey;

  if (!key) {
    return (
      <View testID="chart-nashville" style={[styles.missingKey, { backgroundColor: colors.noteSurface }]}>
        <Text style={[styles.missingKeyText, { color: colors.text }]}>{t('nashville-needs-key')}</Text>
      </View>
    );
  }

  return (
    <View testID="chart-nashville">
      <Text style={[styles.reference, { color: colors.muted }]}>
        {t(keyMode === 'original' ? 'nashville-reference-original' : 'nashville-reference-transposed', {
          key: formatKey(key),
          tonic: `${key.root}${key.accidental ?? ''}`,
        })}
      </Text>
      <CompactView song={song} renderChord={(chord) => toNashville(chord, key)} />
    </View>
  );
}

const styles = StyleSheet.create({
  reference: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  missingKey: {
    padding: 14,
    borderRadius: 8,
  },
  missingKeyText: {
    fontSize: 15,
    lineHeight: 21,
  },
});
