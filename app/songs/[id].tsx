import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Button, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChartView, VisualizationSwitcher } from '../../components/charts/ChartView';
import { Text, View } from '../../components/Themed';
import { TransposeBar } from '../../components/TransposeBar';
import Colors from '../../constants/Colors';
import useColorScheme from '../../hooks/useColorScheme';
import { formatKey, transposeSong } from '../../music/theory';
import { settingsService } from '../../services';
import { VISUALIZATIONS, VisualizationId } from '../../services/settingsService';
import { useLibrary, useSetlists, useSettings } from '../../state/hooks';

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 960,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 48,
    gap: 14,
  },
  intro: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  introText: {
    flex: 1,
    gap: 4,
  },
  artist: {
    fontSize: 24,
    fontWeight: '700',
  },
  meta: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionCount: {
    fontSize: 13,
    fontWeight: '600',
  },
  viewRow: {
    gap: 6,
  },
  makeDefault: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  makeDefaultText: {
    fontSize: 13,
    fontWeight: '700',
  },
  note: {
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderLeftWidth: 3,
    borderRadius: 5,
  },
  noteText: {
    fontSize: 14,
    lineHeight: 20,
  },
  noteLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 16,
  },
  setlistBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  setlistButton: {
    minWidth: 96,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  setlistButtonEnd: {
    justifyContent: 'flex-end',
  },
  setlistButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  setlistPosition: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
  },
});

function asVisualization(value: string | undefined): VisualizationId | undefined {
  return VISUALIZATIONS.includes(value as VisualizationId) ? (value as VisualizationId) : undefined;
}

export default function SongDetailsScreen() {
  const { id, setlistId, position, view } = useLocalSearchParams<{
    id: string;
    setlistId?: string;
    position?: string;
    view?: string;
  }>();
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { songs } = useLibrary();
  const { setlists } = useSetlists();
  const settings = useSettings();
  const insets = useSafeAreaInsets();
  const song = songs.find((item) => item.id === Number(id));

  // Choices made here last for this viewing session only, unless saved as the default.
  const [sessionView, setSessionView] = useState<VisualizationId | undefined>(() => asVisualization(view));
  const [semitones, setSemitones] = useState(0);
  const visualization = sessionView ?? settings.defaultVisualization;
  const displaySong = useMemo(() => (song ? transposeSong(song, semitones) : undefined), [song, semitones]);

  const setlist = setlistId ? setlists.find((item) => item.id === setlistId) : undefined;
  const setlistSongIds = setlist?.songIds.filter((songId) => songs.some((item) => item.id === songId)) ?? [];
  const setlistIndex = position !== undefined ? Number(position) : -1;
  const inSetlist = !!setlist && setlistSongIds[setlistIndex] === Number(id);

  if (!song || !displaySong) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={[styles.emptyText, { color: colors.muted }]}>{t('song-not-found')}</Text>
      </View>
    );
  }

  function openSetlistSong(index: number) {
    router.replace({
      pathname: '/songs/[id]',
      params: { id: String(setlistSongIds[index]), setlistId: setlistId!, position: String(index), view: visualization },
    });
  }

  const meta = [
    song.originalKey ? t('key-label', { key: formatKey(song.originalKey) }) : undefined,
    song.timeSignature ? `${song.timeSignature.beats}/${song.timeSignature.unit}` : undefined,
    song.tempo ? t('tempo-label', { tempo: song.tempo }) : undefined,
  ].filter(Boolean).join('  ·  ');

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: song.name, headerBackTitle: t('back') }} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}>
        <View style={[styles.intro, { borderBottomColor: colors.border }]}>
          <View style={styles.introText}>
            <Text style={[styles.artist, { color: colors.text }]}>{song.artist}</Text>
            {meta ? <Text style={[styles.meta, { color: colors.muted }]}>{meta}</Text> : null}
          </View>
          <Text style={[styles.sectionCount, { color: colors.muted }]}>
            {song.sections.length} {song.sections.length === 1 ? t('section') : t('sections')}
          </Text>
        </View>

        <Button
          title={t('edit-song')}
          onPress={() =>
            router.push({ pathname: '/add-songs', params: { id: String(song.id) } })
          }
          color={colors.accent}
        />

        {song.notes ? (
          <View
            style={[
              styles.note,
              {
                backgroundColor: colors.noteSurface,
                borderLeftColor: colors.accent,
              },
            ]}>
            <Text style={[styles.noteLabel, { color: colors.accent }]}>{t('notes')}</Text>
            <Text style={[styles.noteText, { color: colors.text }]}>{song.notes}</Text>
          </View>
        ) : null}

        <View style={styles.viewRow}>
          <VisualizationSwitcher value={visualization} onChange={setSessionView} />
          {visualization !== settings.defaultVisualization ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => settingsService.update({ defaultVisualization: visualization })}
              style={styles.makeDefault}>
              <Text style={[styles.makeDefaultText, { color: colors.accent }]}>{t('make-default-view')}</Text>
            </Pressable>
          ) : null}
        </View>

        <TransposeBar
          originalKey={song.originalKey}
          semitones={semitones}
          onChange={setSemitones}
        />

        {song.sections.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.muted }]}>{t('no-chord-sections')}</Text>
        ) : (
          <ChartView
            visualization={visualization}
            song={displaySong}
            originalSong={song}
            nashvilleKeyMode={settings.nashvilleKeyMode}
          />
        )}
      </ScrollView>

      {inSetlist ? (
        <View style={[styles.setlistBar, { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8) }]}>
          <Pressable
            accessibilityRole="button"
            disabled={setlistIndex <= 0}
            onPress={() => openSetlistSong(setlistIndex - 1)}
            style={styles.setlistButton}>
            {setlistIndex > 0 ? (
              <>
                <FontAwesomeIcon icon={faChevronLeft} size={12} color={colors.accent} />
                <Text style={[styles.setlistButtonText, { color: colors.accent }]}>{t('previous')}</Text>
              </>
            ) : null}
          </Pressable>
          <Text style={[styles.setlistPosition, { color: colors.muted }]}>
            {setlist.name} · {setlistIndex + 1}/{setlistSongIds.length}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={setlistIndex >= setlistSongIds.length - 1}
            onPress={() => openSetlistSong(setlistIndex + 1)}
            style={[styles.setlistButton, styles.setlistButtonEnd]}>
            {setlistIndex < setlistSongIds.length - 1 ? (
              <>
                <Text style={[styles.setlistButtonText, { color: colors.accent }]}>{t('next')}</Text>
                <FontAwesomeIcon icon={faChevronRight} size={12} color={colors.accent} />
              </>
            ) : null}
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
