import { faArrowDown, faArrowUp, faPlay, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text, View } from '../../components/Themed';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { useUpgradePrompt } from '../../components/UpgradePrompt';
import Colors from '../../constants/Colors';
import useColorScheme from '../../hooks/useColorScheme';
import { setlistService } from '../../services';
import { Features, isPremiumFeatureError } from '../../services/premium';
import { useLibrary, useSetlists } from '../../state/hooks';
import { usePremium } from '../../state/PremiumProvider';

export default function SetlistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const colors = Colors[useColorScheme()];
  const insets = useSafeAreaInsets();
  const { setlists } = useSetlists();
  const { songs } = useLibrary();
  const { hasFeature } = usePremium();
  const { promptUpgrade, upgradePrompt } = useUpgradePrompt();
  const [adding, setAdding] = useState(false);
  const setlist = setlists.find((item) => item.id === id);
  const unlocked = hasFeature(Features.SETLISTS);

  if (!setlist) {
    return (
      <View style={styles.screen}>
        <Text style={[styles.empty, { color: colors.textMuted }]}>{t('setlist-not-found')}</Text>
      </View>
    );
  }

  const songsById = new Map(songs.map((song) => [song.id, song]));
  // Songs deleted from the library are skipped.
  const entries = setlist.songIds
    .map((songId, index) => ({ song: songsById.get(songId), index }))
    .filter((entry) => entry.song !== undefined);
  const playable = setlist.songIds.filter((songId) => songsById.has(songId));

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
    } catch (error) {
      if (isPremiumFeatureError(error)) {
        promptUpgrade(error.featureId);
        return;
      }
      throw error;
    }
  }

  function openSong(songId: number) {
    router.push({
      pathname: '/songs/[id]',
      params: { id: String(songId), setlistId: setlist!.id, position: String(playable.indexOf(songId)) },
    });
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: setlist.name }} />
      <FlatList
        data={entries}
        keyExtractor={(entry) => `${entry.song!.id}-${entry.index}`}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={[styles.empty, { color: colors.textMuted }]}>{t('setlist-empty')}</Text>}
        renderItem={({ item, index }) => (
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <Text style={[styles.position, { color: colors.textMuted }]}>{index + 1}</Text>
            <Pressable accessibilityRole="button" onPress={() => openSong(item.song!.id)} style={styles.rowMain}>
              <Text style={[styles.name, { color: colors.accentText }]}>{item.song!.name}</Text>
              <Text style={[styles.artist, { color: colors.textMuted }]}>{item.song!.artist}</Text>
            </Pressable>
            {unlocked ? (
              <>
                <IconButton
                  label={t('move-up')}
                  icon={faArrowUp}
                  disabled={index === 0}
                  onPress={() => run(() => setlistService.moveSong(setlist.id, item.index, entries[index - 1].index))}
                />
                <IconButton
                  label={t('move-down')}
                  icon={faArrowDown}
                  disabled={index === entries.length - 1}
                  onPress={() => run(() => setlistService.moveSong(setlist.id, item.index, entries[index + 1].index))}
                />
                <IconButton
                  label={t('remove-from-setlist', { song: item.song!.name })}
                  icon={faXmark}
                  onPress={() => run(() => setlistService.removeSongAt(setlist.id, item.index))}
                />
              </>
            ) : null}
          </View>
        )}
      />

      <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 10) }]}>
        <PrimaryButton
          label={t('add-songs-to-setlist')}
          variant="raised"
          height={48}
          onPress={() => (unlocked ? setAdding(true) : promptUpgrade(Features.SETLISTS))}
        />
        <Pressable
          accessibilityRole="button"
          disabled={playable.length === 0}
          onPress={() => openSong(playable[0])}
          style={[styles.play, { backgroundColor: playable.length === 0 ? colors.border : colors.accent }]}>
          <FontAwesomeIcon icon={faPlay} size={12} color={colors.onAccent} />
          <Text style={[styles.playText, { color: colors.onAccent }]}>{t('play-setlist')}</Text>
        </Pressable>
      </View>

      <Modal visible={adding} animationType="slide" transparent onRequestClose={() => setAdding(false)}>
        <View style={[styles.sheetOverlay, { backgroundColor: colors.scrim }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surfaceRaised, borderColor: colors.surfaceRaised, paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>{t('add-songs-to-setlist')}</Text>
              <PrimaryButton label={t('done')} height={44} onPress={() => setAdding(false)} />
            </View>
            <FlatList
              data={songs}
              keyExtractor={(song) => String(song.id)}
              renderItem={({ item }) => {
                const included = setlist.songIds.includes(item.id);
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: included }}
                    accessibilityLabel={t('add-song-to-setlist', { song: item.name })}
                    disabled={included}
                    onPress={() => run(() => setlistService.addSong(setlist.id, item.id))}
                    style={[styles.row, { borderBottomColor: colors.border }]}>
                    <View style={styles.rowMain}>
                      <Text style={[styles.name, { color: included ? colors.textMuted : colors.text }]}>{item.name}</Text>
                      <Text style={[styles.artist, { color: colors.textMuted }]}>{item.artist}</Text>
                    </View>
                    <FontAwesomeIcon icon={included ? faXmark : faPlus} size={14} color={included ? colors.textMuted : colors.accent} />
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
      {upgradePrompt}
    </View>
  );
}

function IconButton({
  label,
  icon,
  disabled = false,
  onPress,
}: {
  label: string;
  icon: typeof faPlus;
  disabled?: boolean;
  onPress: () => void;
}) {
  const colors = Colors[useColorScheme()];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.iconButton}>
      <FontAwesomeIcon icon={icon} size={14} color={disabled ? colors.textMuted : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
  },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  position: {
    width: 28,
    fontSize: 13,
    fontWeight: '600',
  },
  rowMain: {
    flex: 1,
    paddingVertical: 10,
    gap: 2,
    backgroundColor: 'transparent',
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
  },
  artist: {
    fontSize: 13,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    paddingTop: 32,
    paddingHorizontal: 24,
    textAlign: 'center',
    fontSize: 16,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    paddingHorizontal: 16,
  },
  play: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: 22,
  },
  playText: {
    fontSize: 15,
    fontWeight: '700',
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 680,
    maxHeight: '80%',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
});
