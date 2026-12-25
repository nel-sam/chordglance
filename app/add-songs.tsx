import { faPaste, faXmark } from '@fortawesome/free-solid-svg-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArrangementTab } from '../components/edit/ArrangementTab';
import { ChordPickerMode, ChordPickerSheet } from '../components/edit/ChordPickerSheet';
import { DetailsTab } from '../components/edit/DetailsTab';
import {
  addChord,
  chordsInSong,
  deleteChord,
  draftSignature,
  draftTiles,
  draftToInput,
  DraftProblem,
  EditTab,
  emptySection,
  joinWithNextSection,
  moveTilesToNewSection,
  newSectionId,
  replaceChord,
  SectionDraft,
  SongDraft,
  songToDraft,
  splitBar,
  toggleBarLines,
  validateDraft,
} from '../components/edit/editModel';
import { SectionsTab } from '../components/edit/SectionsTab';
import { SectionTypeSheet } from '../components/edit/SectionTypeSheet';
import { PasteChordsSheet } from '../components/edit/PasteChordsSheet';
import { NameDialog } from '../components/NameDialog';
import { TileSelection } from '../components/song/ChordTiles';
import { Text } from '../components/Themed';
import { IconButton } from '../components/ui/IconButton';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useUpgradePrompt } from '../components/UpgradePrompt';
import { sectionTone, Spacing, Type } from '../constants/theme';
import useTheme from '../hooks/useTheme';
import { Chord, Song } from '../models/chords';
import { predefinedSectionTypes, SongSections } from '../models/enums';
import { parseChordSheet } from '../music/chordSheet';
import { songService } from '../services';
import { Features, isPremiumFeatureError } from '../services/premium';
import { useLibrary } from '../state/hooks';
import { usePremium } from '../state/PremiumProvider';

const TABS: EditTab[] = ['details', 'sections', 'arrangement'];

type PickerState = { sectionKey: number; mode: ChordPickerMode; chordIndex?: number; tile?: number } | null;

/** Add a song, or edit one: Details, Sections and Arrangement tabs sharing one unsaved draft. */
export default function EditSongScreen() {
  const { t } = useTranslation();
  const { colors, tones } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { id: editIdParam, tab: tabParam } = useLocalSearchParams<{ id?: string; tab?: string }>();
  // A link may open a specific tab, e.g. /add-songs?id=1&tab=sections.
  const initialTab: EditTab = TABS.includes(tabParam as EditTab) ? (tabParam as EditTab) : 'details';
  const editId = editIdParam ? Number(editIdParam) : undefined;
  const { songs, customSectionTypes } = useLibrary();
  const editingSong = editId === undefined ? undefined : songs.find((song) => song.id === editId);
  const { hasFeature } = usePremium();
  const { promptUpgrade, upgradePrompt } = useUpgradePrompt();

  const [draft, setDraft] = useState<SongDraft>(() => songToDraft(editingSong));
  const initialSignature = useRef(draftSignature(draft));
  const nextSectionKey = useRef(draft.sections.length + 1);
  const [tab, setTab] = useState<EditTab>(initialTab);
  const [openKey, setOpenKey] = useState<number | null>(draft.sections[0]?.key ?? null);
  const [selection, setSelection] = useState<TileSelection | null>(null);
  const [picker, setPicker] = useState<PickerState>(null);
  const [typeSheetFor, setTypeSheetFor] = useState<number | null>(null);
  const [newTypeFor, setNewTypeFor] = useState<number | null>(null);
  const [problem, setProblem] = useState<DraftProblem | null>(null);
  const [confirmLeave, setConfirmLeave] = useState<(() => void) | null>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [importNote, setImportNote] = useState<string | null>(null);
  const leaving = useRef(false);

  // Start again when the screen is reused for a different song.
  useEffect(() => {
    const song = editId === undefined ? undefined : songService.getSong(editId);
    const fresh = songToDraft(song);
    setDraft(fresh);
    initialSignature.current = draftSignature(fresh);
    nextSectionKey.current = fresh.sections.length + 1;
    setOpenKey(fresh.sections[0]?.key ?? null);
    setSelection(null);
    setProblem(null);
    setTab(initialTab);
    leaving.current = false;
    // Only a different song resets the editor.
  }, [editId]);

  const dirty = draftSignature(draft) !== initialSignature.current;

  // Closing with unsaved changes, by any route (close button, back gesture), asks first.
  useEffect(() => {
    return navigation.addListener('beforeRemove', (event) => {
      if (!dirty || leaving.current) return;
      event.preventDefault();
      setConfirmLeave(() => () => {
        leaving.current = true;
        navigation.dispatch(event.data.action);
      });
    });
  }, [navigation, dirty]);

  const songChords = useMemo(() => chordsInSong(draft.sections), [draft.sections]);
  const openSection = draft.sections.find((section) => section.key === openKey);

  function update(changes: Partial<SongDraft>) {
    setDraft((current) => ({ ...current, ...changes }));
    if (problem) setProblem(null);
  }

  function updateSection(key: number, change: Partial<SectionDraft> | ((section: SectionDraft) => SectionDraft)) {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.key === key ? (typeof change === 'function' ? change(section) : { ...section, ...change }) : section,
      ),
    }));
    if (problem) setProblem(null);
  }

  function openSectionByKey(key: number) {
    setOpenKey(key);
    setSelection(null);
  }

  /** Fill the draft from a pasted chord sheet. What the player already typed in Details is kept. */
  function importChordSheet(text: string): boolean {
    const imported = parseChordSheet(text, newSectionId);
    if (imported.sections.length === 0) return false;
    const pasted = songToDraft({
      id: 0,
      sourceType: 'custom',
      name: imported.name ?? '',
      artist: imported.artist ?? '',
      originalKey: imported.key,
      sections: imported.sections,
      arrangement: imported.arrangement,
    } satisfies Song);
    setDraft((current) => {
      const keepKey = current.keyRoot !== null;
      return {
        ...current,
        name: current.name.trim() ? current.name : pasted.name,
        artist: current.artist.trim() ? current.artist : pasted.artist,
        keyRoot: keepKey ? current.keyRoot : pasted.keyRoot,
        keyAccidental: keepKey ? current.keyAccidental : pasted.keyAccidental,
        keyMode: keepKey ? current.keyMode : pasted.keyMode,
        sections: pasted.sections,
        arrangement: pasted.arrangement,
      };
    });
    nextSectionKey.current = pasted.sections.length + 1;
    setPasteOpen(false);
    setProblem(null);
    setImportNote(
      [
        t('paste-chords-done', { count: imported.sections.length }),
        imported.simplified > 0 ? t('paste-chords-simplified', { count: imported.simplified }) : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
    setTab('sections');
    openSectionByKey(pasted.sections[0].key);
    return true;
  }

  /** Move a run of bars into a new section, then ask what type of section it is. */
  function moveToNewSection(sectionKey: number, from: number, to: number) {
    const result = moveTilesToNewSection(draft, sectionKey, from, to, () => nextSectionKey.current++);
    if (!result) return;
    setDraft(result.draft);
    if (problem) setProblem(null);
    openSectionByKey(result.movedKey);
    setTypeSheetFor(result.movedKey);
  }

  function joinNext(sectionKey: number) {
    const joined = joinWithNextSection(draft, sectionKey);
    if (!joined) return;
    setDraft(joined);
    setSelection(null);
    if (problem) setProblem(null);
  }

  function addSection() {
    const section = emptySection(nextSectionKey.current++);
    setDraft((current) => ({ ...current, sections: [...current.sections, section] }));
    openSectionByKey(section.key);
  }

  function removeSection(section: SectionDraft) {
    setDraft((current) => ({
      ...current,
      sections: current.sections.filter((item) => item.key !== section.key),
      arrangement: current.arrangement.filter((entry) => entry.sectionId !== section.id),
    }));
    if (openKey === section.key) {
      const remaining = draft.sections.filter((item) => item.key !== section.key);
      setOpenKey(remaining[0]?.key ?? null);
    }
    setSelection(null);
  }

  function selectedChordIndex(section: SectionDraft): number | undefined {
    if (!selection) return undefined;
    const tile = draftTiles(section)[selection.tile];
    return tile?.[Math.min(selection.chord, tile.length - 1)];
  }

  function openAddChord() {
    if (!openSection) return;
    const barLines = openSection.barEnds !== null;
    setPicker({
      sectionKey: openSection.key,
      tile: selection?.tile,
      mode: { kind: 'add', barLines, showSameBar: barLines && openSection.chords.length > 0 },
    });
  }

  function openChangeChord() {
    if (!openSection) return;
    const chordIndex = selectedChordIndex(openSection);
    if (chordIndex === undefined) return;
    setPicker({ sectionKey: openSection.key, chordIndex, mode: { kind: 'change', chord: openSection.chords[chordIndex] } });
  }

  function applyAdd(chord: Chord, placement: 'same' | 'new') {
    if (!picker) return;
    updateSection(picker.sectionKey, (section) => addChord(section, chord, placement, picker.tile));
    setPicker(null);
  }

  function applyUpdate(chord: Chord) {
    if (!picker || picker.chordIndex === undefined) return;
    const chordIndex = picker.chordIndex;
    updateSection(picker.sectionKey, (section) => replaceChord(section, chordIndex, chord));
    setPicker(null);
  }

  function deleteSelected() {
    if (!openSection) return;
    const chordIndex = selectedChordIndex(openSection);
    if (chordIndex === undefined) return;
    updateSection(openSection.key, (section) => deleteChord(section, chordIndex));
    setSelection(null);
  }

  function splitSelected() {
    if (!openSection || !selection) return;
    const tile = selection.tile;
    updateSection(openSection.key, (section) => splitBar(section, tile));
    // Keep the original bar selected; the moved chord is now the next tile.
    setSelection({ tile, chord: 0 });
  }

  function toggleSectionType(sectionKey: number, type: SongSections) {
    updateSection(sectionKey, (section) => {
      const labels = section.label.includes(type) ? section.label.filter((label) => label !== type) : [...section.label, type];
      return { ...section, label: predefinedSectionTypes.filter((label) => labels.includes(label)) };
    });
  }

  function openNewSectionType(sectionKey: number) {
    if (!hasFeature(Features.CUSTOM_SECTIONS)) {
      setTypeSheetFor(null);
      promptUpgrade(Features.CUSTOM_SECTIONS);
      return;
    }
    setTypeSheetFor(null);
    setNewTypeFor(sectionKey);
  }

  async function saveNewSectionType(name: string) {
    const sectionKey = newTypeFor;
    setNewTypeFor(null);
    if (sectionKey === null || !name.trim()) return;
    try {
      const type = await songService.addCustomSectionType(name);
      updateSection(sectionKey, { customName: type });
    } catch (error) {
      if (isPremiumFeatureError(error)) {
        promptUpgrade(error.featureId);
      } else {
        throw error;
      }
    }
  }

  function leave() {
    leaving.current = true;
    if (router.canGoBack()) {
      router.back();
    } else if (editingSong) {
      router.replace({ pathname: '/songs/[id]', params: { id: String(editingSong.id) } });
    } else {
      router.replace('/');
    }
  }

  function close() {
    if (dirty) {
      setConfirmLeave(() => leave);
      return;
    }
    leave();
  }

  async function save() {
    const found = validateDraft(draft);
    if (found) {
      // Take the player to the problem.
      setProblem(found);
      setTab(found.tab);
      if (found.sectionKey !== undefined) openSectionByKey(found.sectionKey);
      return;
    }

    const input = draftToInput(draft);
    try {
      if (editingSong) {
        await songService.updateSong(editingSong.id, input);
        leave();
        return;
      }
      await songService.createSong(input);
      leaving.current = true;
      router.replace('/');
    } catch (error) {
      if (isPremiumFeatureError(error)) {
        promptUpgrade(error.featureId);
        return;
      }
      throw error;
    }
  }

  const typeSection = draft.sections.find((section) => section.key === typeSheetFor);
  const pickerSection = draft.sections.find((section) => section.key === picker?.sectionKey);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 12 }]}>
      <View style={styles.header}>
        <IconButton icon={faXmark} label={t('close')} onPress={close} />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {editingSong ? t('edit-song-title') : t('add-song-title')}
        </Text>
        <PrimaryButton label={t('save')} height={44} onPress={save} style={styles.save} />
      </View>
      <View style={styles.tabs}>
        <SegmentedControl
          variant="tab"
          options={TABS.map((value) => ({ value, label: t(`edit-tab-${value}`) }))}
          selected={tab}
          onSelect={(value) => {
            setTab(value);
            setSelection(null);
          }}
          height={44}
          fontSize={16}
        />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView
          scrollEnabled={scrollEnabled}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
          {tab === 'details' && !editingSong ? (
            <PrimaryButton
              label={t('paste-chords')}
              accessibilityLabel={`${t('paste-chords')}. ${t('paste-chords-hint')}`}
              icon={faPaste}
              variant="raised"
              onPress={() => (hasFeature(Features.IMPORT_EXPORT) ? setPasteOpen(true) : promptUpgrade(Features.IMPORT_EXPORT))}
              style={styles.paste}
            />
          ) : null}
          {tab === 'sections' && importNote ? (
            <Text accessibilityRole="alert" style={[styles.importNote, { color: colors.accentText }]}>
              {importNote}
            </Text>
          ) : null}
          {tab === 'details' ? (
            <DetailsTab
              draft={draft}
              onChange={update}
              problem={problem?.tab === 'details' ? t(problem.message) : undefined}
            />
          ) : null}
          {tab === 'sections' ? (
            <SectionsTab
              sections={draft.sections}
              openKey={openKey}
              onOpen={openSectionByKey}
              selection={selection}
              onSelect={setSelection}
              onUpdate={(key, changes) => updateSection(key, changes)}
              onRemove={removeSection}
              onAdd={addSection}
              onAddChord={openAddChord}
              onChangeChord={openChangeChord}
              onSplitBar={splitSelected}
              onDeleteChord={deleteSelected}
              onToggleBarLines={(key) => {
                updateSection(key, toggleBarLines);
                setSelection(null);
              }}
              onEditType={setTypeSheetFor}
              onMoveToNewSection={moveToNewSection}
              canJoinNext={(key) => joinWithNextSection(draft, key) !== null}
              onJoinNext={joinNext}
              problem={problem?.tab === 'sections' ? { message: t(problem.message), sectionKey: problem.sectionKey } : undefined}
            />
          ) : null}
          {tab === 'arrangement' ? (
            <ArrangementTab
              draft={draft}
              onChange={(arrangement) => update({ arrangement })}
              onDragStateChange={(dragging) => setScrollEnabled(!dragging)}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <ChordPickerSheet
        visible={picker !== null}
        mode={picker?.mode ?? { kind: 'add', barLines: false, showSameBar: false }}
        songChords={songChords}
        tone={tones[pickerSection ? sectionTone(pickerSection) : 'neutral']}
        onAdd={applyAdd}
        onUpdate={applyUpdate}
        onClose={() => setPicker(null)}
      />

      <PasteChordsSheet
        visible={pasteOpen}
        replacesSections={draft.sections.some((section) => section.chords.length > 0)}
        onImport={importChordSheet}
        onClose={() => setPasteOpen(false)}
      />

      <SectionTypeSheet
        visible={typeSection !== undefined}
        labels={typeSection?.label ?? []}
        customName={typeSection?.customName}
        customTypes={customSectionTypes}
        canCreateTypes={hasFeature(Features.CUSTOM_SECTIONS)}
        onToggleType={(type) => typeSheetFor !== null && toggleSectionType(typeSheetFor, type)}
        onToggleCustom={(name) =>
          typeSheetFor !== null &&
          updateSection(typeSheetFor, (section) => ({ ...section, customName: section.customName === name ? undefined : name }))
        }
        onClearTypes={() =>
          typeSheetFor !== null && updateSection(typeSheetFor, (section) => ({ ...section, label: [], customName: undefined }))
        }
        onNewType={() => typeSheetFor !== null && openNewSectionType(typeSheetFor)}
        onClose={() => setTypeSheetFor(null)}
      />

      <NameDialog
        visible={newTypeFor !== null}
        title={t('new-section-type')}
        label={t('section-type-name')}
        submitLabel={t('add')}
        onCancel={() => setNewTypeFor(null)}
        onSubmit={(name) => void saveNewSectionType(name)}
      />

      <NameDialog
        visible={confirmLeave !== null}
        title={t('discard-changes-title')}
        message={t('discard-changes-message')}
        submitLabel={t('discard')}
        destructive
        onCancel={() => setConfirmLeave(null)}
        onSubmit={() => {
          const proceed = confirmLeave;
          setConfirmLeave(null);
          proceed?.();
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
  paste: {
    marginBottom: 20,
  },
  importNote: {
    ...Type.label,
    marginBottom: 14,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.screen,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '800',
  },
  save: {
    minWidth: 74,
    borderRadius: 16,
  },
  tabs: {
    paddingHorizontal: Spacing.screen,
    paddingTop: 16,
    paddingBottom: 12,
  },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 680,
    paddingHorizontal: Spacing.screen,
    paddingTop: 8,
  },
});
