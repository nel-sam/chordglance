import { faListUl, faMusic, faPlus, faSliders, faStar, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AdBanner } from '../components/AdBanner';
import { StructureMap } from '../components/song/StructureMap';
import { Text } from '../components/Themed';
import { IconButton } from '../components/ui/IconButton';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import { useUpgradePrompt } from '../components/UpgradePrompt';
import { Fonts, Radius, Spacing, Type } from '../constants/theme';
import useTheme from '../hooks/useTheme';
import { Song } from '../models/chords';
import { formatKey } from '../music/theory';
import { adsService, favoritesService, songService } from '../services';
import { Features, FREE_CUSTOM_SONG_LIMIT } from '../services/premium';
import { useFavorites, useLibrary } from '../state/hooks';
import { openPaywall } from '../state/paywall';
import { usePremium } from '../state/PremiumProvider';

export default function MySongsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { songs } = useLibrary();
  const { songIds: favoriteIds } = useFavorites();
  const { hasFeature } = usePremium();
  const { promptUpgrade, upgradePrompt } = useUpgradePrompt();
  const [pendingDelete, setPendingDelete] = useState<Song | null>(null);
  // Favorites first; each group keeps the library's order.
  const orderedSongs = useMemo(() => {
    const favorites = new Set(favoriteIds);
    return [...songs.filter((song) => favorites.has(song.id)), ...songs.filter((song) => !favorites.has(song.id))];
  }, [songs, favoriteIds]);
  const customSongCount = songs.filter((song) => song.sourceType === 'custom').length;
  const unlimitedSongs = hasFeature(Features.UNLIMITED_CUSTOM_SONGS);

  function confirmDelete() {
    if (!pendingDelete) {
      return;
    }

    void songService.deleteSong(pendingDelete.id);
    setPendingDelete(null);
  }

  function addSong() {
    // The service enforces the limit too; checking first avoids an editor the user cannot save.
    if (!songService.canCreateSong()) {
      promptUpgrade(Features.UNLIMITED_CUSTOM_SONGS);
      return;
    }
    router.push('/add-songs');
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 12 }]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[Type.title, styles.title, { color: colors.text }]}>
          {t('my-songs')}
        </Text>
        <View style={styles.headerActions}>
          <IconButton icon={faListUl} label={t('setlists')} onPress={() => router.push('/setlists')} />
          <IconButton icon={faSliders} label={t('settings')} onPress={() => router.push('/settings')} />
        </View>
      </View>

      <FlatList
        data={orderedSongs}
        keyExtractor={(song) => String(song.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={<Text style={[Type.body, styles.empty, { color: colors.textMuted }]}>{t('no-songs-yet')}</Text>}
        renderItem={({ item }) => (
          <Swipeable
            overshootRight={false}
            rightThreshold={40}
            renderRightActions={() => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('delete-song', { song: item.name })}
                onPress={() => setPendingDelete(item)}
                style={[styles.deleteAction, { backgroundColor: colors.danger }]}>
                <FontAwesomeIcon icon={faTrashCan} color={colors.onDanger} />
                <Text style={[styles.deleteActionText, { color: colors.onDanger }]}>{t('delete')}</Text>
              </Pressable>
            )}>
            <SongCard
              song={item}
              favorite={favoriteIds.includes(item.id)}
              onOpen={() => {
                router.push({ pathname: '/songs/[id]', params: { id: String(item.id) } });
                // Every few songs, a full-screen ad covers the song as it opens (Free only).
                void adsService.songOpened();
              }}
              onToggleFavorite={() => void favoritesService.toggle(item.id)}
            />
          </Swipeable>
        )}
      />

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <AdBanner />
        {unlimitedSongs ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('custom-song-count', { count: customSongCount, limit: FREE_CUSTOM_SONG_LIMIT })}. ${t('upgrade-to-pro')}`}
            onPress={() => void openPaywall()}
            style={styles.limit}>
            <Text style={[Type.meta, styles.limitText, { color: colors.textMuted }]}>
              {t('custom-song-count', { count: customSongCount, limit: FREE_CUSTOM_SONG_LIMIT })}
            </Text>
            <View style={styles.limitBlocks} importantForAccessibility="no-hide-descendants">
              {Array.from({ length: FREE_CUSTOM_SONG_LIMIT }, (_, index) => (
                <View
                  key={index}
                  style={[
                    styles.limitBlock,
                    {
                      backgroundColor: index < customSongCount ? colors.accent : colors.border,
                      borderTopLeftRadius: index === 0 ? 5 : 2,
                      borderBottomLeftRadius: index === 0 ? 5 : 2,
                      borderTopRightRadius: index === FREE_CUSTOM_SONG_LIMIT - 1 ? 5 : 2,
                      borderBottomRightRadius: index === FREE_CUSTOM_SONG_LIMIT - 1 ? 5 : 2,
                    },
                  ]}
                />
              ))}
            </View>
          </Pressable>
        )}
        <PrimaryButton label={t('add-song-title')} icon={faPlus} onPress={addSong} />
      </View>
      {upgradePrompt}

      <Modal
        visible={pendingDelete !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingDelete(null)}>
        <View style={[styles.confirmOverlay, { backgroundColor: colors.scrim }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('cancel')}
            onPress={() => setPendingDelete(null)}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.confirmDialog, { backgroundColor: colors.surfaceRaised }]} accessibilityViewIsModal>
            <Text style={[Type.songName, { color: colors.text }]}>{t('delete-song-title')}</Text>
            <Text style={[Type.body, styles.confirmMessage, { color: colors.textMuted }]}>
              {t('delete-song-message', { song: pendingDelete?.name ?? '' })}
            </Text>
            <View style={styles.confirmActions}>
              <PrimaryButton
                label={t('cancel')}
                variant="raised"
                fill={colors.border}
                height={48}
                onPress={() => setPendingDelete(null)}
              />
              <PrimaryButton
                label={t('delete')}
                fill={colors.danger}
                textColor={colors.onDanger}
                height={48}
                onPress={confirmDelete}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SongCard({
  song,
  favorite,
  onOpen,
  onToggleFavorite,
}: {
  song: Song;
  favorite: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const key = song.originalKey ? formatKey(song.originalKey) : undefined;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      {/* The whole card opens the song; the star sits on top and only toggles the favourite. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[song.name, song.artist, key ? t('key-label', { key }) : undefined].filter(Boolean).join(', ')}
        onPress={onOpen}
        style={({ pressed }) => [styles.cardPress, { opacity: pressed ? 0.85 : 1 }]}>
        <View style={styles.cardRow}>
          <View style={[styles.keyTile, { backgroundColor: colors.accent }]}>
            {key ? (
              <Text
                maxFontSizeMultiplier={1}
                adjustsFontSizeToFit
                numberOfLines={1}
                style={[styles.keyText, { color: colors.onAccent }]}>
                {key}
              </Text>
            ) : (
              <FontAwesomeIcon icon={faMusic} size={22} color={colors.onAccent} />
            )}
          </View>
          <View style={styles.cardText}>
            <Text style={[Type.songName, { color: colors.text }]}>{song.name}</Text>
            <Text style={[Type.meta, { color: colors.textMuted }]}>{song.artist}</Text>
          </View>
          <View style={styles.starSpace} />
        </View>
        <StructureMap song={song} size="list" />
      </Pressable>
      <IconButton
        icon={faStar}
        label={t('favorite-song', { song: song.name })}
        selected={favorite}
        color={favorite ? colors.accentText : colors.border}
        background="transparent"
        onPress={onToggleFavorite}
        style={styles.star}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.screen,
    paddingBottom: 18,
  },
  title: {
    flex: 1,
    paddingLeft: 4,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  listContent: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 720,
    paddingHorizontal: Spacing.screen,
    paddingBottom: 16,
    gap: 10,
  },
  card: {
    borderRadius: Radius.card,
  },
  cardPress: {
    padding: 14,
    gap: 14,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  keyTile: {
    width: 54,
    height: 54,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  keyText: {
    fontFamily: Fonts.narrow,
    fontSize: 28,
  },
  cardText: {
    flex: 1,
  },
  starSpace: {
    width: 44,
  },
  star: {
    position: 'absolute',
    top: 19,
    right: 14,
  },
  deleteAction: {
    width: 92,
    marginLeft: 8,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  deleteActionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  empty: {
    paddingTop: 32,
    textAlign: 'center',
  },
  footer: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 720,
    paddingTop: 10,
    paddingHorizontal: Spacing.screen,
    gap: 16,
  },
  limit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 4,
  },
  limitText: {
    flexShrink: 1,
  },
  limitBlocks: {
    flexDirection: 'row',
    gap: 3,
  },
  limitBlock: {
    width: 20,
    height: 8,
  },
  confirmOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  confirmDialog: {
    width: '100%',
    maxWidth: 420,
    padding: 22,
    borderRadius: Radius.card,
  },
  confirmMessage: {
    marginTop: 10,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 24,
  },
});
