import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Radius, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { Song } from '../../models/chords';
import { formatKey, toNashville } from '../../music/theory';
import { NashvilleKeyMode } from '../../services/settingsService';
import { Text } from '../Themed';
import { CompactView } from './CompactView';

const REFERENCE_HEIGHT = 32;

/**
 * Chords as scale degrees of the song's key, in the Compact layout and sizing.
 * `song` is the original or the transposed song, depending on the user's Nashville key setting.
 */
export function NashvilleView({
  song,
  keyMode,
  availableHeight,
}: {
  song: Song;
  keyMode: NashvilleKeyMode;
  availableHeight?: number;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const key = song.originalKey;

  if (!key) {
    return (
      <View testID="chart-nashville" style={[styles.missingKey, { backgroundColor: colors.surface }]}>
        <Text style={[Type.body, { color: colors.text }]}>{t('nashville-needs-key')}</Text>
      </View>
    );
  }

  return (
    <View testID="chart-nashville">
      <Text style={[styles.reference, { color: colors.textMuted }]}>
        {t(keyMode === 'original' ? 'nashville-reference-original' : 'nashville-reference-transposed', {
          key: formatKey(key),
          tonic: `${key.root}${key.accidental ?? ''}`,
        })}
      </Text>
      <CompactView
        song={song}
        renderChord={(chord) => toNashville(chord, key)}
        availableHeight={availableHeight === undefined ? undefined : availableHeight - REFERENCE_HEIGHT}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  reference: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    marginBottom: 12,
  },
  missingKey: {
    padding: 16,
    borderRadius: Radius.card,
  },
});
