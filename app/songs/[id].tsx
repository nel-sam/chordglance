import { faChevronLeft, faChevronRight, faPen, faStar, faThumbtack } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChartView, VisualizationSwitcher } from '../../components/charts/ChartView';
import { StructureMap } from '../../components/song/StructureMap';
import { Text } from '../../components/Themed';
import { TransposeBar } from '../../components/TransposeBar';
import { IconButton } from '../../components/ui/IconButton';
import { Fonts, Spacing, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { formatKey, transposeSong } from '../../music/theory';
import { favoritesService, settingsService } from '../../services';
import { VISUALIZATIONS, VisualizationId } from '../../services/settingsService';
import { useFavorites, useLibrary, useSetlists, useSettings } from '../../state/hooks';

function asVisualization(value: string | undefined): VisualizationId | undefined {
  return VISUALIZATIONS.includes(value as VisualizationId) ? (value as VisualizationId) : undefined;
}

const CONTENT_GAP = 16;
const CONTENT_TOP = 8;
const CONTENT_BOTTOM = 16;

export default function SongDetailsScreen() {
  const { id, setlistId, position, view } = useLocalSearchParams<{
    id: string;
    setlistId?: string;
    position?: string;
    view?: string;
  }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { songs } = useLibrary();
  const { setlists } = useSetlists();
  const { songIds: favoriteIds } = useFavorites();
  const settings = useSettings();
  const insets = useSafeAreaInsets();
  const song = songs.find((item) => item.id === Number(id));

  // Choices made here last for this viewing session only, unless saved as the default.
  const [sessionView, setSessionView] = useState<VisualizationId | undefined>(() => asVisualization(view));
  const [semitones, setSemitones] = useState(0);
  const [scrollHeight, setScrollHeight] = useState(0);
  const [topHeight, setTopHeight] = useState(0);
  const visualization = sessionView ?? settings.defaultVisualization;
  const displaySong = useMemo(() => (song ? transposeSong(song, semitones) : undefined), [song, semitones]);

  const setlist = setlistId ? setlists.find((item) => item.id === setlistId) : undefined;
  const setlistSongIds = setlist?.songIds.filter((songId) => songs.some((item) => item.id === songId)) ?? [];
  const setlistIndex = position !== undefined ? Number(position) : -1;
  const inSetlist = !!setlist && setlistSongIds[setlistIndex] === Number(id);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  if (!song || !displaySong) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 12 }]}>
        <View style={styles.padded}>
          <IconButton icon={faChevronLeft} label={t('back')} onPress={goBack} />
          <Text style={[Type.body, styles.notFound, { color: colors.textMuted }]}>{t('song-not-found')}</Text>
        </View>
      </View>
    );
  }

  function openSetlistSong(index: number) {
    router.replace({
      pathname: '/songs/[id]',
      params: { id: String(setlistSongIds[index]), setlistId: setlistId!, position: String(index), view: visualization },
    });
  }

  const favorite = favoriteIds.includes(song.id);
  const meta = [
    song.originalKey ? formatKey(song.originalKey) : undefined,
    song.timeSignature ? `${song.timeSignature.beats}/${song.timeSignature.unit}` : undefined,
    song.tempo ? t('tempo-label', { tempo: song.tempo }) : undefined,
  ].filter(Boolean).join(', ');
  // The space between the view tabs and the transpose bar, for views that fit the whole song on screen.
  const availableHeight =
    scrollHeight > 0 && topHeight > 0 ? scrollHeight - CONTENT_TOP - topHeight - CONTENT_GAP - CONTENT_BOTTOM : undefined;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 12 }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        onLayout={(event) => setScrollHeight(event.nativeEvent.layout.height)}
        contentContainerStyle={styles.content}>
        <View style={styles.top} onLayout={(event) => setTopHeight(event.nativeEvent.layout.height)}>
          <View style={styles.actions}>
            <IconButton icon={faChevronLeft} label={t('back')} onPress={goBack} />
            <View style={styles.actionsEnd}>
              <IconButton
                icon={faPen}
                label={t('edit-song')}
                onPress={() => router.push({ pathname: '/add-songs', params: { id: String(song.id) } })}
              />
              <IconButton
                icon={faStar}
                label={t('favorite')}
                selected={favorite}
                color={favorite ? colors.accentText : colors.textMuted}
                onPress={() => void favoritesService.toggle(song.id)}
              />
            </View>
          </View>

          <View style={styles.titleBlock}>
            <Text accessibilityRole="header" style={[Type.title, { color: colors.text }]}>
              {song.name}
            </Text>
            <View style={styles.subtitle}>
              <Text style={[Type.meta, styles.artist, { color: colors.textMuted }]}>{song.artist}</Text>
              {meta ? <Text style={[styles.meta, { color: colors.textMuted }]}>{meta}</Text> : null}
            </View>
            {song.notes ? (
              <Text style={[Type.body, { color: colors.textMuted }]}>{song.notes}</Text>
            ) : null}
          </View>

          <StructureMap song={song} size="full" testID="structure-map" />

          <View style={styles.views}>
            <VisualizationSwitcher value={visualization} onChange={setSessionView} />
            {visualization !== settings.defaultVisualization ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => settingsService.update({ defaultVisualization: visualization })}
                style={styles.makeDefault}>
                <FontAwesomeIcon icon={faThumbtack} size={16} color={colors.accentText} />
                <Text style={[styles.makeDefaultText, { color: colors.accentText }]}>{t('make-default-view')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {song.sections.length === 0 ? (
          <Text style={[Type.body, { color: colors.textMuted }]}>{t('no-chord-sections')}</Text>
        ) : (
          <ChartView
            visualization={visualization}
            song={displaySong}
            originalSong={song}
            nashvilleKeyMode={settings.nashvilleKeyMode}
            availableHeight={availableHeight}
          />
        )}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {inSetlist ? (
          <View style={styles.setlistBar}>
            <Pressable
              accessibilityRole="button"
              disabled={setlistIndex <= 0}
              onPress={() => openSetlistSong(setlistIndex - 1)}
              style={styles.setlistButton}>
              {setlistIndex > 0 ? (
                <>
                  <FontAwesomeIcon icon={faChevronLeft} size={14} color={colors.accentText} />
                  <Text style={[styles.setlistButtonText, { color: colors.accentText }]}>{t('previous')}</Text>
                </>
              ) : null}
            </Pressable>
            <Text style={[styles.setlistPosition, { color: colors.textMuted }]} numberOfLines={1}>
              {setlist.name} · {setlistIndex + 1}/{setlistSongIds.length}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={setlistIndex >= setlistSongIds.length - 1}
              onPress={() => openSetlistSong(setlistIndex + 1)}
              style={[styles.setlistButton, styles.setlistButtonEnd]}>
              {setlistIndex < setlistSongIds.length - 1 ? (
                <>
                  <Text style={[styles.setlistButtonText, { color: colors.accentText }]}>{t('next')}</Text>
                  <FontAwesomeIcon icon={faChevronRight} size={14} color={colors.accentText} />
                </>
              ) : null}
            </Pressable>
          </View>
        ) : null}
        <TransposeBar originalKey={song.originalKey} semitones={semitones} onChange={setSemitones} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: Spacing.screen,
    gap: 16,
  },
  notFound: {
    marginTop: 8,
  },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 960,
    flexGrow: 1,
    paddingHorizontal: Spacing.screen,
    paddingTop: CONTENT_TOP,
    paddingBottom: CONTENT_BOTTOM,
    gap: CONTENT_GAP,
  },
  top: {
    gap: 16,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionsEnd: {
    flexDirection: 'row',
    gap: 8,
  },
  titleBlock: {
    gap: 2,
  },
  subtitle: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: 12,
  },
  artist: {
    flexShrink: 1,
  },
  meta: {
    fontFamily: Fonts.narrow,
    fontSize: 18,
    lineHeight: 22,
  },
  views: {
    gap: 12,
  },
  makeDefault: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  makeDefaultText: {
    fontSize: 17,
    fontWeight: '700',
  },
  bottom: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 960,
    paddingHorizontal: Spacing.screen,
    paddingTop: 8,
    gap: 8,
  },
  setlistBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    fontSize: 16,
    fontWeight: '700',
  },
  setlistPosition: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
  },
});
