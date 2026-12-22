import { faChevronRight, faPen, faPlus, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NameDialog } from '../../components/NameDialog';
import { Text, View } from '../../components/Themed';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { useUpgradePrompt } from '../../components/UpgradePrompt';
import Colors from '../../constants/Colors';
import useColorScheme from '../../hooks/useColorScheme';
import { setlistService } from '../../services';
import { Features, isPremiumFeatureError } from '../../services/premium';
import { Setlist } from '../../services/setlistService';
import { useSetlists } from '../../state/hooks';
import { usePremium } from '../../state/PremiumProvider';

export default function SetlistsScreen() {
  const { t } = useTranslation();
  const colors = Colors[useColorScheme()];
  const { setlists } = useSetlists();
  const insets = useSafeAreaInsets();
  const { hasFeature } = usePremium();
  const { promptUpgrade, upgradePrompt } = useUpgradePrompt();
  const [dialog, setDialog] = useState<{ mode: 'create' } | { mode: 'rename'; setlist: Setlist } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Setlist | null>(null);
  const unlocked = hasFeature(Features.SETLISTS);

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

  function startCreate() {
    if (!unlocked) {
      promptUpgrade(Features.SETLISTS);
      return;
    }
    setDialog({ mode: 'create' });
  }

  async function submitName(name: string) {
    const current = dialog;
    setDialog(null);
    if (current?.mode === 'create') {
      await run(async () => {
        const setlist = await setlistService.createSetlist(name);
        router.push({ pathname: '/setlists/[id]', params: { id: setlist.id } });
      });
    } else if (current?.mode === 'rename') {
      await run(() => setlistService.renameSetlist(current.setlist.id, name));
    }
  }

  return (
    <View style={styles.screen}>
      {unlocked ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={() => promptUpgrade(Features.SETLISTS)}
          style={[styles.banner, { backgroundColor: colors.surface, borderLeftColor: colors.accent }]}>
          <Text style={[styles.bannerText, { color: colors.text }]}>{t('setlists-pro-banner')}</Text>
        </Pressable>
      )}
      <FlatList
        data={setlists}
        keyExtractor={(setlist) => setlist.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textMuted }]}>{t('no-setlists-yet')}</Text>
        }
        renderItem={({ item }) => (
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/setlists/[id]', params: { id: item.id } })}
              style={styles.rowMain}>
              <Text style={[styles.name, { color: colors.accentText }]}>{item.name}</Text>
              <Text style={[styles.count, { color: colors.textMuted }]}>
                {t('setlist-song-count', { count: item.songIds.length })}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('rename-setlist', { name: item.name })}
              onPress={() => (unlocked ? setDialog({ mode: 'rename', setlist: item }) : promptUpgrade(Features.SETLISTS))}
              style={styles.iconButton}>
              <FontAwesomeIcon icon={faPen} size={14} color={colors.textMuted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('delete-setlist', { name: item.name })}
              onPress={() => setPendingDelete(item)}
              style={styles.iconButton}>
              <FontAwesomeIcon icon={faTrashCan} size={14} color={colors.textMuted} />
            </Pressable>
            <FontAwesomeIcon icon={faChevronRight} size={12} color={colors.textMuted} />
          </View>
        )}
      />
      <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 10) }]}>
        <PrimaryButton label={t('new-setlist')} icon={faPlus} onPress={startCreate} />
      </View>

      <NameDialog
        visible={dialog !== null}
        title={dialog?.mode === 'rename' ? t('rename-setlist-title') : t('new-setlist')}
        label={t('setlist-name')}
        initialValue={dialog?.mode === 'rename' ? dialog.setlist.name : ''}
        onCancel={() => setDialog(null)}
        onSubmit={submitName}
      />
      <NameDialog
        visible={pendingDelete !== null}
        title={t('delete-setlist-title')}
        message={t('delete-setlist-message', { name: pendingDelete?.name ?? '' })}
        submitLabel={t('delete')}
        destructive
        onCancel={() => setPendingDelete(null)}
        onSubmit={async () => {
          const setlist = pendingDelete;
          setPendingDelete(null);
          if (setlist) {
            await setlistService.deleteSetlist(setlist.id);
          }
        }}
      />
      {upgradePrompt}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  banner: {
    margin: 16,
    marginBottom: 0,
    padding: 14,
    borderLeftWidth: 3,
    borderRadius: 5,
  },
  bannerText: {
    fontSize: 14,
    lineHeight: 20,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
  },
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowMain: {
    flex: 1,
    paddingVertical: 12,
    gap: 3,
  },
  name: {
    fontSize: 17,
    fontWeight: '700',
  },
  count: {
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
    textAlign: 'center',
    fontSize: 16,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    paddingHorizontal: 24,
  },
});
