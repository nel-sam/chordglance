import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { faArrowUp, faLock, faMinus, faPlus, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
	Button,
	KeyboardAvoidingView,
	Modal,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	TextInput,
} from 'react-native';

import { sectionTitle, sectionTranslationKey } from '../components/sectionNames';
import { Text, View } from '../components/Themed';
import { useUpgradePrompt } from '../components/UpgradePrompt';
import Colors from '../constants/Colors';
import useColorScheme from '../hooks/useColorScheme';
import {
	ArrangementEntry,
	Chord,
	ChordAccidental,
	ChordExtension,
	ChordQuality,
	ChordRoot,
	formatChord,
	KeyMode,
	SongSection,
	TimeSignature,
} from '../models/chords';
import { predefinedSectionTypes, SongSections } from '../models/enums';
import { songService } from '../services';
import { Features, isPremiumFeatureError } from '../services/premium';
import { SongInput } from '../services/songService';
import { useLibrary } from '../state/hooks';
import { usePremium } from '../state/PremiumProvider';

interface SectionDraft {
	key: number;
	id: string;
	label: SongSections[];
	customName?: string;
	chords: Chord[];
	notes: string;
	/** null when the bar lines are not known; otherwise one flag per chord, true when a bar ends after it. */
	barEnds: boolean[] | null;
	repeat: number;
}

interface ChordEditorTarget {
	sectionKey: number;
	chordIndex?: number;
}

interface ChordDraft {
	root: ChordRoot | null;
	accidental?: ChordAccidental;
	quality?: ChordQuality;
	extension?: ChordExtension;
	bassRoot?: ChordRoot;
	bassAccidental?: ChordAccidental;
	beats?: string;
}

const chordRoots: ChordRoot[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const chordAccidentals: ChordAccidental[] = ['♯', '♭'];
const chordQualities: ChordQuality[] = ['min', 'maj', 'add', 'sus', 'dim', 'aug'];
const chordExtensions: ChordExtension[] = ['2', '4', '♭5', '6', '7', '9', '11', '13'];
const beatOptions = ['1', '2', '3', '4', '5', '6', '7', '8'];
const keyModes: KeyMode[] = ['major', 'minor'];
const timeSignatures: TimeSignature[] = [
	{ beats: 2, unit: 4 },
	{ beats: 3, unit: 4 },
	{ beats: 4, unit: 4 },
	{ beats: 5, unit: 4 },
	{ beats: 6, unit: 8 },
	{ beats: 7, unit: 8 },
	{ beats: 12, unit: 8 },
];

function formatTimeSignature(timeSignature: TimeSignature) {
	return `${timeSignature.beats}/${timeSignature.unit}`;
}

function emptyChordDraft(): ChordDraft {
	return { root: null };
}

let sectionIdCounter = 0;
function newSectionId() {
	sectionIdCounter += 1;
	return `s-${Date.now().toString(36)}-${sectionIdCounter}`;
}

function emptySection(key: number): SectionDraft {
	return { key, id: newSectionId(), label: [SongSections.Verse], chords: [], notes: '', barEnds: null, repeat: 1 };
}

function sectionToDraft(section: SongSection, key: number): SectionDraft {
	return {
		key,
		id: section.id,
		label: [...section.label],
		customName: section.customName,
		chords: section.chords.map((chord) => ({ ...chord })),
		notes: section.notes ?? '',
		barEnds: barEndsFromMeasures(section.chords.length, section.measures),
		repeat: section.repeat ?? 1,
	};
}

function barEndsFromMeasures(chordCount: number, measures?: number[]): boolean[] | null {
	if (!measures || measures.reduce((sum, count) => sum + count, 0) !== chordCount) {
		return null;
	}
	const barEnds = new Array<boolean>(chordCount).fill(false);
	let position = 0;
	for (const count of measures) {
		position += count;
		barEnds[position - 1] = true;
	}
	return barEnds;
}

function measuresFromBarEnds(barEnds: boolean[]): number[] {
	const measures: number[] = [];
	let count = 0;
	barEnds.forEach((endsBar, index) => {
		count += 1;
		if (endsBar || index === barEnds.length - 1) {
			measures.push(count);
			count = 0;
		}
	});
	return measures;
}

export default function AddSongsScreen() {
	const { t } = useTranslation();
	const { id: editIdParam } = useLocalSearchParams<{ id?: string }>();
	const editId = editIdParam ? Number(editIdParam) : undefined;
	const { songs, customSectionTypes } = useLibrary();
	const editingSong = editId === undefined ? undefined : songs.find((song) => song.id === editId);
	const { hasFeature } = usePremium();
	const { promptUpgrade, upgradePrompt } = useUpgradePrompt();
	const colorScheme = useColorScheme();
	const colors = Colors[colorScheme];
	const [name, setName] = useState('');
	const [artist, setArtist] = useState('');
	const [notes, setNotes] = useState('');
	const [keyRoot, setKeyRoot] = useState<ChordRoot | null>(null);
	const [keyAccidental, setKeyAccidental] = useState<ChordAccidental | undefined>();
	const [keyMode, setKeyMode] = useState<KeyMode>('major');
	const [timeSignature, setTimeSignature] = useState<string | null>(null);
	const [tempo, setTempo] = useState('');
	const [arrangement, setArrangement] = useState<ArrangementEntry[]>([]);
	const nextSectionKey = useRef(2);
	const [sections, setSections] = useState<SectionDraft[]>([emptySection(1)]);
	const [chordEditorTarget, setChordEditorTarget] = useState<ChordEditorTarget | null>(null);
	const [chordDraft, setChordDraft] = useState<ChordDraft>(emptyChordDraft());
	const [newTypeFor, setNewTypeFor] = useState<number | null>(null);
	const [newTypeName, setNewTypeName] = useState('');
	const canSave =
		name.trim().length > 0 &&
		artist.trim().length > 0 &&
		sections.length > 0 &&
		sections.every((section) => (section.label.length > 0 || !!section.customName) && section.chords.length > 0);

	useFocusEffect(
		useCallback(() => {
			const song = editId === undefined ? undefined : songService.getSong(editId);
			setName(song?.name ?? '');
			setArtist(song?.artist ?? '');
			setNotes(song?.notes ?? '');
			setKeyRoot(song?.originalKey?.root ?? null);
			setKeyAccidental(song?.originalKey?.accidental);
			setKeyMode(song?.originalKey?.mode ?? 'major');
			setTimeSignature(song?.timeSignature ? formatTimeSignature(song.timeSignature) : null);
			setTempo(song?.tempo ? String(song.tempo) : '');
			setArrangement(song?.arrangement ? song.arrangement.map((entry) => ({ ...entry })) : []);
			setSections(
				song
					? song.sections.map((section, index) => sectionToDraft(section, index + 1))
					: [emptySection(1)],
			);
			nextSectionKey.current = (song?.sections.length ?? 1) + 1;
			setChordEditorTarget(null);
			setChordDraft(emptyChordDraft());
		}, [editId]),
	);

	function updateSection(key: number, update: (section: SectionDraft) => SectionDraft) {
		setSections((current) => current.map((section) => (section.key === key ? update(section) : section)));
	}

	function addSection() {
		const key = nextSectionKey.current++;
		setSections((current) => [...current, emptySection(key)]);
	}

	function removeSection(section: SectionDraft) {
		setSections((current) => current.filter((item) => item.key !== section.key));
		setArrangement((current) => current.filter((entry) => entry.sectionId !== section.id));
	}

	function toggleSectionType(sectionKey: number, type: SongSections) {
		updateSection(sectionKey, (section) => {
			const labels = section.label.includes(type)
				? section.label.filter((label) => label !== type)
				: [...section.label, type];

			return {
				...section,
				label: predefinedSectionTypes.filter((label) => labels.includes(label)),
			};
		});
	}

	function toggleCustomType(sectionKey: number, type: string) {
		updateSection(sectionKey, (section) => ({
			...section,
			customName: section.customName === type ? undefined : type,
		}));
	}

	function openNewSectionType(sectionKey: number) {
		if (!hasFeature(Features.CUSTOM_SECTIONS)) {
			promptUpgrade(Features.CUSTOM_SECTIONS);
			return;
		}
		setNewTypeName('');
		setNewTypeFor(sectionKey);
	}

	async function saveNewSectionType() {
		const sectionKey = newTypeFor;
		if (sectionKey === null || !newTypeName.trim()) {
			return;
		}
		try {
			const type = await songService.addCustomSectionType(newTypeName);
			updateSection(sectionKey, (section) => ({ ...section, customName: type }));
			setNewTypeFor(null);
		} catch (error) {
			setNewTypeFor(null);
			if (isPremiumFeatureError(error)) {
				promptUpgrade(error.featureId);
			} else {
				throw error;
			}
		}
	}

	function toggleBarLines(sectionKey: number) {
		updateSection(sectionKey, (section) => ({
			...section,
			// Turning bar lines on starts with one chord per bar.
			barEnds: section.barEnds ? null : section.chords.map(() => true),
		}));
	}

	function toggleBarEnd(sectionKey: number, chordIndex: number) {
		updateSection(sectionKey, (section) => ({
			...section,
			barEnds: section.barEnds?.map((endsBar, index) => (index === chordIndex ? !endsBar : endsBar)) ?? null,
		}));
	}

	function changeSectionRepeat(sectionKey: number, change: number) {
		updateSection(sectionKey, (section) => ({ ...section, repeat: Math.max(1, Math.min(16, section.repeat + change)) }));
	}

	function addToArrangement(sectionId: string) {
		setArrangement((current) => [...current, { sectionId }]);
	}

	function changeArrangementRepeat(index: number, change: number) {
		setArrangement((current) =>
			current.map((entry, i) =>
				i === index ? { ...entry, repeat: Math.max(1, Math.min(16, (entry.repeat ?? 1) + change)) } : entry,
			),
		);
	}

	function moveArrangementEntryUp(index: number) {
		if (index === 0) return;
		setArrangement((current) => {
			const next = [...current];
			[next[index - 1], next[index]] = [next[index], next[index - 1]];
			return next;
		});
	}

	function openChordEditor(sectionKey: number, chordIndex?: number) {
		const section = sections.find((item) => item.key === sectionKey);
		const chord = chordIndex === undefined ? undefined : section?.chords[chordIndex];

		setChordDraft(
			chord
				? {
					root: chord.root,
					accidental: chord.accidental,
					quality: chord.quality,
					extension: chord.extension,
					bassRoot: chord.bass?.root,
					bassAccidental: chord.bass?.accidental,
					beats: chord.beats ? String(chord.beats) : undefined,
				}
				: emptyChordDraft(),
		);
		setChordEditorTarget({ sectionKey, chordIndex });
	}

	function closeChordEditor() {
		setChordEditorTarget(null);
		setChordDraft(emptyChordDraft());
	}

	function toggleRoot(root: ChordRoot) {
		setChordDraft((current) => ({ ...current, root: current.root === root ? null : root }));
	}

	function toggleModifier<K extends 'accidental' | 'extension' | 'bassRoot' | 'bassAccidental' | 'beats'>(
		modifier: K,
		value: NonNullable<ChordDraft[K]>,
	) {
		setChordDraft((current) => ({
			...current,
			[modifier]: current[modifier] === value ? undefined : value,
		}));
	}

	function toggleQuality(quality: ChordQuality) {
		setChordDraft((current) => {
			const nextQuality = current.quality === quality ? undefined : quality;
			const allowedExtensions = getAllowedExtensions(nextQuality);
			const extension = current.extension;

			return {
				...current,
				quality: nextQuality,
				extension: extension && allowedExtensions.includes(extension) ? extension : undefined,
			};
		});
	}

	function saveChord() {
		if (!chordEditorTarget || !chordDraft.root) {
			return;
		}

		const chord: Chord = { root: chordDraft.root };
		if (chordDraft.accidental) chord.accidental = chordDraft.accidental;
		if (chordDraft.quality) chord.quality = chordDraft.quality;
		if (chordDraft.extension) chord.extension = chordDraft.extension;
		if (chordDraft.bassRoot) {
			chord.bass = { root: chordDraft.bassRoot };
			if (chordDraft.bassAccidental) chord.bass.accidental = chordDraft.bassAccidental;
		}
		if (chordDraft.beats) chord.beats = Number(chordDraft.beats);

		updateSection(chordEditorTarget.sectionKey, (section) => {
			if (chordEditorTarget.chordIndex === undefined) {
				return {
					...section,
					chords: [...section.chords, chord],
					// A new chord starts its own bar.
					barEnds: section.barEnds ? [...section.barEnds, true] : null,
				};
			}
			return {
				...section,
				chords: section.chords.map((item, index) => (index === chordEditorTarget.chordIndex ? chord : item)),
			};
		});
		closeChordEditor();
	}

	function removeChord(sectionKey: number, chordIndex: number) {
		updateSection(sectionKey, (section) => {
			const barEnds = section.barEnds?.filter((_, index) => index !== chordIndex) ?? null;
			if (barEnds && barEnds.length > 0) {
				barEnds[barEnds.length - 1] = true;
			}
			return {
				...section,
				chords: section.chords.filter((_, index) => index !== chordIndex),
				barEnds,
			};
		});
	}

	async function saveSong() {
		if (!canSave) {
			return;
		}

		const tempoValue = Number.parseInt(tempo, 10);
		const sectionIds = new Set(sections.map((section) => section.id));
		const input: SongInput = {
			name: name.trim(),
			artist: artist.trim(),
			notes: notes.trim() || undefined,
			originalKey: keyRoot ? { root: keyRoot, accidental: keyAccidental, mode: keyMode } : undefined,
			timeSignature: timeSignatures.find((item) => formatTimeSignature(item) === timeSignature),
			tempo: Number.isFinite(tempoValue) && tempoValue > 0 ? tempoValue : undefined,
			arrangement: arrangement.filter((entry) => sectionIds.has(entry.sectionId)),
			sections: sections.map((section) => ({
				id: section.id,
				label: [...section.label],
				customName: section.customName,
				chords: [...section.chords],
				notes: section.notes.trim() || undefined,
				measures: section.barEnds ? measuresFromBarEnds(section.barEnds) : undefined,
				repeat: section.repeat > 1 ? section.repeat : undefined,
			})),
		};

		try {
			if (editingSong) {
				await songService.updateSong(editingSong.id, input);
				router.setParams({ id: undefined });
				router.back();
				return;
			}

			await songService.createSong(input);
			router.replace('/');
		} catch (error) {
			if (isPremiumFeatureError(error)) {
				promptUpgrade(error.featureId);
				return;
			}
			throw error;
		}
	}

	function cancelEdit() {
		if (!editingSong) {
			return;
		}

		router.setParams({ id: undefined });
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace({ pathname: '/songs/[id]', params: { id: String(editingSong.id) } });
		}
	}

	return (
		<View style={styles.screen}>
			<KeyboardAvoidingView
				behavior={Platform.OS === 'ios' ? 'padding' : undefined}
				style={styles.keyboard}>
				<ScrollView
					contentContainerStyle={styles.content}
					keyboardShouldPersistTaps="handled"
					showsVerticalScrollIndicator={false}>
					<Text style={[styles.heading, { color: colors.text }]}>
						{editingSong ? t('edit-song-title') : t('add-song-title')}
					</Text>

					<View style={styles.form}>
						<FormField label={t('song-title')} colors={colors}>
							<TextInput
								accessibilityLabel={t('song-title')}
								autoCapitalize="words"
								placeholder={t('song-title-placeholder')}
								placeholderTextColor={colors.muted}
								returnKeyType="next"
								value={name}
								onChangeText={setName}
								style={[styles.input, { color: colors.text }]}
							/>
						</FormField>

						<FormField label={t('artist')} colors={colors}>
							<TextInput
								accessibilityLabel={t('artist')}
								autoCapitalize="words"
								placeholder={t('artist-placeholder')}
								placeholderTextColor={colors.muted}
								returnKeyType="next"
								value={artist}
								onChangeText={setArtist}
								style={[styles.input, { color: colors.text }]}
							/>
						</FormField>

						<View style={styles.field}>
							<Text style={[styles.label, { color: colors.muted }]}>{t('song-key-optional')}</Text>
							<ChordOptionGroup
								colors={colors}
								options={chordRoots.map((root) => ({ value: root, label: root }))}
								selected={keyRoot}
								onSelect={(root) => setKeyRoot((current) => (current === root ? null : root))}
							/>
							{keyRoot ? (
								<>
									<ChordOptionGroup
										colors={colors}
										options={chordAccidentals.map((accidental) => ({ value: accidental, label: accidental }))}
										selected={keyAccidental}
										onSelect={(value) => setKeyAccidental((current) => (current === value ? undefined : value))}
									/>
									<ChoiceRow
										colors={colors}
										options={keyModes.map((mode) => ({ value: mode, label: t(`key-mode-${mode}`) }))}
										selected={keyMode}
										onSelect={(mode) => setKeyMode(mode)}
									/>
								</>
							) : null}
						</View>

						<View style={styles.field}>
							<Text style={[styles.label, { color: colors.muted }]}>{t('time-signature-optional')}</Text>
							<ChoiceRow
								colors={colors}
								options={timeSignatures.map((item) => ({ value: formatTimeSignature(item), label: formatTimeSignature(item) }))}
								selected={timeSignature}
								onSelect={(value) => setTimeSignature((current) => (current === value ? null : value))}
							/>
						</View>

						<FormField label={t('tempo-optional')} colors={colors}>
							<TextInput
								accessibilityLabel={t('tempo-optional')}
								keyboardType="number-pad"
								placeholder={t('tempo-placeholder')}
								placeholderTextColor={colors.muted}
								value={tempo}
								onChangeText={(value) => setTempo(value.replace(/[^0-9]/g, '').slice(0, 3))}
								style={[styles.input, { color: colors.text }]}
							/>
						</FormField>

						<FormField label={t('notes-optional')} colors={colors}>
							<TextInput
								accessibilityLabel={t('notes-optional')}
								multiline
								placeholder={t('song-notes-placeholder')}
								placeholderTextColor={colors.muted}
								textAlignVertical="top"
								value={notes}
								onChangeText={setNotes}
								style={[styles.input, styles.notesInput, { color: colors.text }]}
							/>
						</FormField>
					</View>

					<View style={styles.sectionsHeading}>
						<Text style={[styles.subheading, { color: colors.text }]}>{t('sections')}</Text>
						<Text style={[styles.requiredHint, { color: colors.muted }]}>{t('chords-required')}</Text>
					</View>

					{sections.map((section, index) => (
						<View
							key={section.key}
							style={[styles.sectionEditor, { borderTopColor: colors.border }]}>
							<View style={styles.sectionHeading}>
								<View style={styles.sectionHeadingTitle}>
									<Text style={[styles.sectionNumber, { color: colors.accent }]}>
										{String(index + 1).padStart(2, '0')}
									</Text>
									<Text style={[styles.sectionTitle, { color: colors.text }]}>
										{sectionTitle(section, t)}
									</Text>
								</View>
								<Pressable
									accessibilityRole="button"
									accessibilityLabel={t('remove-section')}
									onPress={() => removeSection(section)}
									style={styles.iconButton}>
									<FontAwesomeIcon icon={faTrashCan} color={colors.muted} />
								</Pressable>
							</View>

							<Text style={[styles.label, { color: colors.muted }]}>{t('section-type')}</Text>
							<View style={styles.choiceRow}>
								{predefinedSectionTypes.map((type) => {
									const selected = section.label.includes(type);

									return (
										<Pressable
											key={type}
											accessibilityRole="button"
											accessibilityState={{ selected }}
											onPress={() =>
												toggleSectionType(section.key, type)
											}
											style={[
												styles.choice,
												{
													backgroundColor: selected ? colors.accent : colors.surface,
													borderColor: selected ? colors.accent : colors.border,
												},
											]}>
											<Text
												style={[
													styles.choiceText,
													{ color: selected ? colors.accentForeground : colors.text },
												]}>
												{t(sectionTranslationKey(type))}
											</Text>
										</Pressable>
									);
								})}
								{[...new Set([...customSectionTypes, ...(section.customName ? [section.customName] : [])])].map((type) => {
									const selected = section.customName === type;

									return (
										<Pressable
											key={`custom-${type}`}
											accessibilityRole="button"
											accessibilityState={{ selected }}
											onPress={() => toggleCustomType(section.key, type)}
											style={[
												styles.choice,
												{
													backgroundColor: selected ? colors.accent : colors.surface,
													borderColor: selected ? colors.accent : colors.border,
												},
											]}>
											<Text
												style={[
													styles.choiceText,
													{ color: selected ? colors.accentForeground : colors.text },
												]}>
												{type}
											</Text>
										</Pressable>
									);
								})}
								<Pressable
									accessibilityRole="button"
									accessibilityLabel={t('new-section-type')}
									onPress={() => openNewSectionType(section.key)}
									style={[styles.choice, styles.newTypeChoice, { borderColor: colors.border }]}>
									<FontAwesomeIcon
										icon={hasFeature(Features.CUSTOM_SECTIONS) ? faPlus : faLock}
										size={11}
										color={colors.muted}
									/>
									<Text style={[styles.choiceText, { color: colors.muted }]}>{t('new-section-type')}</Text>
								</Pressable>
							</View>

							<Text style={[styles.label, { color: colors.muted }]}>{t('chord-sequence')}</Text>
							<View style={styles.selectedChords}>
								{section.chords.length === 0 ? (
									<Text style={[styles.emptyChords, { color: colors.muted }]}>{t('no-chords-yet')}</Text>
								) : (
									section.chords.map((chord, chordIndex) => (
										<View key={`${section.key}-${chordIndex}`} style={styles.chordWithBar}>
										<View style={[styles.selectedChord]}>
											<Pressable
												accessibilityRole="button"
												accessibilityLabel={t('edit-chord', { chord: formatChord(chord) })}
												onPress={() => openChordEditor(section.key, chordIndex)}
												style={styles.chordChipEdit}>
												<Text style={[styles.selectedChordText, { color: colors.text }]}>
													{formatChord(chord)}
												</Text>
											</Pressable>
											<Pressable
												accessibilityRole="button"
												accessibilityLabel={t('remove-chord', { chord: formatChord(chord) })}
												onPress={() => removeChord(section.key, chordIndex)}
												style={styles.chordChipRemove}>
												<FontAwesomeIcon icon={faXmark} size={12} color={colors.muted} />
											</Pressable>
										</View>
										{section.barEnds && chordIndex < section.chords.length - 1 ? (
											<Pressable
												accessibilityRole="button"
												accessibilityLabel={t(section.barEnds[chordIndex] ? 'join-bar' : 'split-bar')}
												accessibilityState={{ selected: section.barEnds[chordIndex] }}
												onPress={() => toggleBarEnd(section.key, chordIndex)}
												hitSlop={6}
												style={styles.barDivider}>
												<Text
													style={[
														styles.barDividerText,
														{ color: section.barEnds[chordIndex] ? colors.accent : colors.disabledText },
													]}>
													{section.barEnds[chordIndex] ? '|' : '·'}
												</Text>
											</Pressable>
										) : null}
										</View>
									))
								)}
							</View>
							<Button
								title={t('append-chord')}
								onPress={() => openChordEditor(section.key)}
								color={colors.accent}
							/>

							<View style={styles.sectionOptions}>
								<Pressable
									accessibilityRole="switch"
									accessibilityState={{ checked: section.barEnds !== null }}
									onPress={() => toggleBarLines(section.key)}
									style={[
										styles.choice,
										{
											backgroundColor: section.barEnds ? colors.accent : colors.surface,
											borderColor: section.barEnds ? colors.accent : colors.border,
										},
									]}>
									<Text
										style={[
											styles.choiceText,
											{ color: section.barEnds ? colors.accentForeground : colors.text },
										]}>
										{t('bar-lines')}
									</Text>
								</Pressable>
								<Stepper
									colors={colors}
									label={t('repeat-section', { count: section.repeat })}
									onDecrease={() => changeSectionRepeat(section.key, -1)}
									onIncrease={() => changeSectionRepeat(section.key, 1)}
								/>
							</View>
							{section.barEnds ? (
								<Text style={[styles.hint, { color: colors.muted }]}>{t('bar-lines-hint')}</Text>
							) : null}

							<FormField label={t('section-notes-optional')} colors={colors}>
								<TextInput
									accessibilityLabel={t('section-notes-optional')}
									placeholder={t('section-notes-placeholder')}
									placeholderTextColor={colors.muted}
									value={section.notes}
									onChangeText={(value) =>
										updateSection(section.key, (item) => ({ ...item, notes: value }))
									}
									style={[styles.input, { color: colors.text }]}
								/>
							</FormField>
						</View>
					))}

					<Button title={t('add-section')} onPress={addSection} color={colors.accent} />

					<View style={[styles.arrangementEditor, { borderTopColor: colors.border }]}>
						<Text style={[styles.subheading, { color: colors.text }]}>{t('arrangement-optional')}</Text>
						<Text style={[styles.hint, { color: colors.muted }]}>{t('arrangement-hint')}</Text>
						{arrangement.map((entry, index) => {
							const section = sections.find((item) => item.id === entry.sectionId);
							if (!section) {
								return null;
							}
							const sectionNumber = sections.indexOf(section) + 1;
							return (
								<View key={`${entry.sectionId}-${index}`} style={styles.arrangementRow}>
									<Text style={[styles.arrangementName, { color: colors.text }]} numberOfLines={1}>
										{index + 1}. {sectionTitle(section, t) || t('section-number', { number: sectionNumber })}
									</Text>
									<Stepper
										colors={colors}
										label={`×${entry.repeat ?? 1}`}
										onDecrease={() => changeArrangementRepeat(index, -1)}
										onIncrease={() => changeArrangementRepeat(index, 1)}
									/>
									<Pressable
										accessibilityRole="button"
										accessibilityLabel={t('move-up')}
										disabled={index === 0}
										onPress={() => moveArrangementEntryUp(index)}
										style={styles.iconButton}>
										<FontAwesomeIcon icon={faArrowUp} size={14} color={index === 0 ? colors.disabledText : colors.muted} />
									</Pressable>
									<Pressable
										accessibilityRole="button"
										accessibilityLabel={t('remove-from-arrangement')}
										onPress={() => setArrangement((current) => current.filter((_, i) => i !== index))}
										style={styles.iconButton}>
										<FontAwesomeIcon icon={faXmark} size={14} color={colors.muted} />
									</Pressable>
								</View>
							);
						})}
						<View style={styles.choiceRow}>
							{sections.map((section, index) => (
								<Pressable
									key={section.key}
									accessibilityRole="button"
									accessibilityLabel={t('add-to-arrangement', { section: sectionTitle(section, t) || t('section-number', { number: index + 1 }) })}
									onPress={() => addToArrangement(section.id)}
									style={[styles.choice, styles.newTypeChoice, { borderColor: colors.border }]}>
									<FontAwesomeIcon icon={faPlus} size={11} color={colors.accent} />
									<Text style={[styles.choiceText, { color: colors.text }]}>
										{sectionTitle(section, t) || t('section-number', { number: index + 1 })}
									</Text>
								</Pressable>
							))}
						</View>
					</View>
					{editingSong ? (
						<Button title={t('cancel')} onPress={cancelEdit} color={colors.muted} />
					) : null}
					<Button
						title={editingSong ? t('save-changes') : t('save-song')}
						onPress={saveSong}
						disabled={!canSave}
						color={colors.accent}
					/>
				</ScrollView>
			</KeyboardAvoidingView>

			<Modal
				visible={chordEditorTarget !== null}
				transparent
				animationType="slide"
				onRequestClose={closeChordEditor}>
				<View style={[styles.modalOverlay, { backgroundColor: colors.scrim }]}>
					<Pressable
						accessibilityRole="button"
						accessibilityLabel={t('cancel')}
						onPress={closeChordEditor}
						style={StyleSheet.absoluteFill}
					/>
					<View style={[styles.modalSheet]}>
						<View style={[styles.modalHandle]} />
						<View style={styles.modalHeader}>
							<Text style={[styles.modalTitle, { color: colors.text }]}>
								{chordEditorTarget?.chordIndex !== undefined
									? t('edit-chord-title')
									: t('new-chord-title')}
							</Text>
							<Pressable
								accessibilityRole="button"
								accessibilityLabel={t('cancel')}
								onPress={closeChordEditor}
								style={styles.modalClose}>
								<FontAwesomeIcon icon={faXmark} color={colors.muted} />
							</Pressable>
						</View>

						<ScrollView
							style={styles.modalScroll}
							contentContainerStyle={styles.modalContent}
							keyboardShouldPersistTaps="handled">
							<View style={[styles.chordPreview]}>
								<Text style={[styles.chordPreviewValue, { color: colors.text }]}>
									{formatChordDraft(chordDraft)}
								</Text>
							</View>
							<ChordOptionGroup
								colors={colors}
								options={chordRoots.map((root) => ({ value: root, label: root }))}
								selected={chordDraft.root}
								onSelect={toggleRoot}
							/>
							<ChordOptionGroup
								colors={colors}
								options={chordAccidentals.map((accidental) => ({
									value: accidental,
									label: accidental,
								}))}
								selected={chordDraft.accidental}
								onSelect={(value) => toggleModifier('accidental', value)}
							/>
							<ChordOptionGroup
								colors={colors}
								options={chordQualities.map((quality) => ({ value: quality, label: quality }))}
								selected={chordDraft.quality}
								onSelect={toggleQuality}
							/>
							<ChordOptionGroup
								colors={colors}
								options={chordExtensions.map((extension) => ({ value: extension, label: extension }))}
								selected={chordDraft.extension}
								onSelect={(value) => toggleModifier('extension', value)}
								isOptionDisabled={(extension) => !getAllowedExtensions(chordDraft.quality).includes(extension)}
							/>
							<Text style={[styles.label, { color: colors.muted }]}>{t('bass-note-optional')}</Text>
							<ChordOptionGroup
								colors={colors}
								options={chordRoots.map((root) => ({ value: root, label: root }))}
								selected={chordDraft.bassRoot}
								onSelect={(value) => toggleModifier('bassRoot', value)}
							/>
							{chordDraft.bassRoot ? (
								<ChordOptionGroup
									colors={colors}
									options={chordAccidentals.map((accidental) => ({ value: accidental, label: accidental }))}
									selected={chordDraft.bassAccidental}
									onSelect={(value) => toggleModifier('bassAccidental', value)}
								/>
							) : null}
							<Text style={[styles.label, { color: colors.muted }]}>{t('beats-optional')}</Text>
							<ChoiceRow
								colors={colors}
								options={beatOptions.map((beats) => ({ value: beats, label: beats }))}
								selected={chordDraft.beats ?? null}
								onSelect={(value) => toggleModifier('beats', value)}
							/>
						</ScrollView>

						<View style={[styles.modalActions, { borderTopColor: colors.border }]}>
							<Button title={t('cancel')} onPress={closeChordEditor} color={colors.muted} />
							<Button
								title={chordEditorTarget?.chordIndex !== undefined ? t('save-chord') : t('append-chord')}
								disabled={!chordDraft.root}
								onPress={saveChord}
								color={colors.accent}
							/>
						</View>
					</View>
				</View>
			</Modal>

			<Modal
				visible={newTypeFor !== null}
				transparent
				animationType="fade"
				onRequestClose={() => setNewTypeFor(null)}>
				<View style={[styles.dialogOverlay, { backgroundColor: colors.scrim }]}>
					<View style={[styles.dialog, { borderColor: colors.border }]}>
						<Text style={[styles.modalTitle, { color: colors.text }]}>{t('new-section-type')}</Text>
						<FormField label={t('section-type-name')} colors={colors}>
							<TextInput
								accessibilityLabel={t('section-type-name')}
								autoFocus
								autoCapitalize="words"
								placeholder={t('section-type-placeholder')}
								placeholderTextColor={colors.muted}
								value={newTypeName}
								onChangeText={setNewTypeName}
								onSubmitEditing={saveNewSectionType}
								style={[styles.input, { color: colors.text }]}
							/>
						</FormField>
						<View style={styles.dialogActions}>
							<Button title={t('cancel')} onPress={() => setNewTypeFor(null)} color={colors.muted} />
							<Button
								title={t('add')}
								disabled={!newTypeName.trim()}
								onPress={saveNewSectionType}
								color={colors.accent}
							/>
						</View>
					</View>
				</View>
			</Modal>
			{upgradePrompt}
		</View>
	);
}

function FormField({
	label,
	colors,
	children,
}: {
	label: string;
	colors: (typeof Colors)['light'];
	children: React.ReactNode;
}) {
	return (
		<View style={styles.field}>
			<Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
			<View style={[styles.inputFrame, { backgroundColor: colors.surface, borderColor: colors.border }]}>
				{children}
			</View>
		</View>
	);
}

/** Single choice where any option can be picked directly; tapping the selected one clears it. */
function ChoiceRow<T extends string>({
	colors,
	options,
	selected,
	onSelect,
}: {
	colors: (typeof Colors)['light'];
	options: readonly { value: T; label: string }[];
	selected: T | null;
	onSelect: (value: T) => void;
}) {
	return (
		<View style={styles.choiceRow}>
			{options.map((option) => {
				const isSelected = selected === option.value;
				return (
					<Pressable
						key={option.value}
						accessibilityRole="button"
						accessibilityState={{ selected: isSelected }}
						onPress={() => onSelect(option.value)}
						style={[
							styles.choice,
							{
								backgroundColor: isSelected ? colors.accent : colors.choiceSurface,
								borderColor: isSelected ? colors.accent : colors.border,
							},
						]}>
						<Text style={[styles.choiceText, { color: isSelected ? colors.accentForeground : colors.text }]}>
							{option.label}
						</Text>
					</Pressable>
				);
			})}
		</View>
	);
}

function Stepper({
	colors,
	label,
	onDecrease,
	onIncrease,
}: {
	colors: (typeof Colors)['light'];
	label: string;
	onDecrease: () => void;
	onIncrease: () => void;
}) {
	const { t } = useTranslation();
	return (
		<View style={styles.stepper}>
			<Pressable accessibilityRole="button" accessibilityLabel={t('decrease')} onPress={onDecrease} style={styles.stepperButton}>
				<FontAwesomeIcon icon={faMinus} size={12} color={colors.muted} />
			</Pressable>
			<Text style={[styles.stepperLabel, { color: colors.text }]}>{label}</Text>
			<Pressable accessibilityRole="button" accessibilityLabel={t('increase')} onPress={onIncrease} style={styles.stepperButton}>
				<FontAwesomeIcon icon={faPlus} size={12} color={colors.muted} />
			</Pressable>
		</View>
	);
}

function ChordOptionGroup<T extends string>({
	colors,
	options,
	selected,
	onSelect,
	isOptionDisabled,
}: {
	colors: (typeof Colors)['light'];
	options: readonly { value: T; label: string }[];
	selected: T | null | undefined;
	onSelect: (value: T) => void;
	isOptionDisabled?: (value: T) => boolean;
}) {
	return (
		<View style={styles.choiceRow}>
			{options.map((option) => {
				const isSelected = selected === option.value;
				const isDisabled = !isSelected && (
					(selected !== null && selected !== undefined) ||
					(isOptionDisabled?.(option.value) ?? false)
				);

				return (
					<Pressable
						key={option.value}
						disabled={isDisabled}
						accessibilityRole="button"
						accessibilityState={{ selected: isSelected, disabled: isDisabled }}
						onPress={() => onSelect(option.value)}
						style={[
							styles.choice,
							{
								backgroundColor: isSelected ? colors.accent : colors.choiceSurface,
								borderColor: isDisabled
									? colors.disabledSurface
									: isSelected
										? colors.accent
										: colors.border,
							},
						]}>
						<Text
							style={[
								styles.choiceText,
								{
									color: isSelected
										? colors.accentForeground
										: isDisabled
											? colors.disabledText
											: colors.text,
								},
							]}>
							{option.label}
						</Text>
					</Pressable>
				);
			})}
		</View>
	);
}

function formatChordDraft(draft: ChordDraft) {
	if (!draft.root) {
		return '—';
	}

	const chord: Chord = { root: draft.root };
	if (draft.accidental) chord.accidental = draft.accidental;
	if (draft.quality) chord.quality = draft.quality;
	if (draft.extension) chord.extension = draft.extension;
	return formatChord(chord);
}

function getAllowedExtensions(quality?: ChordQuality): ChordExtension[] {
	switch (quality) {
		case 'sus':
			return ['2', '4'];
		case 'min':
			return ['6', '7', '9', '11', '13'];
		case 'maj':
			return ['7', '9', '11', '13'];
		case 'dim':
		case 'aug':
			return ['7'];
		default:
			return chordExtensions;
	}
}


const styles = StyleSheet.create({
	screen: {
		flex: 1,
	},
	keyboard: {
		flex: 1,
	},
	content: {
		alignSelf: 'center',
		width: '100%',
		maxWidth: 680,
		flexGrow: 1,
		paddingHorizontal: 24,
		paddingTop: 32,
		paddingBottom: 36,
	},
	heading: {
		fontSize: 28,
		fontWeight: '700',
		marginBottom: 28,
	},
	form: {
		gap: 20,
	},
	sectionsHeading: {
		flexDirection: 'row',
		alignItems: 'baseline',
		justifyContent: 'space-between',
		marginTop: 34,
		marginBottom: 4,
	},
	subheading: {
		fontSize: 20,
		fontWeight: '700',
	},
	requiredHint: {
		fontSize: 12,
	},
	sectionEditor: {
		borderTopWidth: StyleSheet.hairlineWidth,
		paddingTop: 20,
		paddingBottom: 24,
		gap: 12,
	},
	sectionHeading: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		marginBottom: 4,
	},
	sectionHeadingTitle: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
	},
	sectionNumber: {
		fontSize: 14,
		fontWeight: '700',
	},
	sectionTitle: {
		fontSize: 17,
		fontWeight: '700',
	},
	iconButton: {
		width: 40,
		height: 40,
		alignItems: 'center',
		justifyContent: 'center',
	},
	choiceRow: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: 8,
	},
	choice: {
		minHeight: 38,
		justifyContent: 'center',
		paddingHorizontal: 12,
		borderWidth: 1,
		borderRadius: 19,
	},
	choiceText: {
		fontSize: 13,
		fontWeight: '600',
	},
	selectedChords: {
		minHeight: 48,
		flexDirection: 'row',
		alignItems: 'center',
		flexWrap: 'wrap',
		gap: 8,
	},
	emptyChords: {
		fontSize: 14,
	},
	chordWithBar: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
	},
	barDivider: {
		minWidth: 16,
		minHeight: 38,
		alignItems: 'center',
		justifyContent: 'center',
	},
	barDividerText: {
		fontSize: 22,
		fontWeight: '700',
	},
	sectionOptions: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		flexWrap: 'wrap',
		gap: 8,
	},
	hint: {
		fontSize: 13,
		lineHeight: 18,
	},
	newTypeChoice: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
	},
	stepper: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
	},
	stepperButton: {
		width: 36,
		height: 36,
		alignItems: 'center',
		justifyContent: 'center',
	},
	stepperLabel: {
		minWidth: 40,
		textAlign: 'center',
		fontSize: 14,
		fontWeight: '700',
	},
	arrangementEditor: {
		marginTop: 24,
		paddingTop: 20,
		borderTopWidth: StyleSheet.hairlineWidth,
		gap: 10,
	},
	arrangementRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
	},
	arrangementName: {
		flex: 1,
		fontSize: 15,
		fontWeight: '600',
	},
	dialogOverlay: {
		flex: 1,
		justifyContent: 'center',
		padding: 24,
	},
	dialog: {
		alignSelf: 'center',
		width: '100%',
		maxWidth: 420,
		padding: 20,
		gap: 16,
		borderRadius: 14,
		borderWidth: StyleSheet.hairlineWidth,
	},
	dialogActions: {
		flexDirection: 'row',
		justifyContent: 'flex-end',
		gap: 12,
	},
	selectedChord: {
		minHeight: 38,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		paddingHorizontal: 12,
		borderRadius: 19,
	},
	chordChipEdit: {
		minHeight: 38,
		justifyContent: 'center',
		paddingLeft: 12,
	},
	chordChipRemove: {
		width: 34,
		minHeight: 38,
		alignItems: 'center',
		justifyContent: 'center',
	},
	selectedChordText: {
		fontSize: 14,
		fontWeight: '700',
	},
	chordPreview: {
		minHeight: 76,
		alignItems: 'center',
		justifyContent: 'center',
		paddingHorizontal: 16,
		borderRadius: 8,
		marginTop: 4,
	},
	chordPreviewValue: {
		fontSize: 28,
		fontWeight: '700',
	},
	modalOverlay: {
		flex: 1,
		justifyContent: 'flex-end',
	},
	modalSheet: {
		alignSelf: 'center',
		width: '100%',
		maxWidth: 680,
		maxHeight: '90%',
		borderWidth: 1,
		borderBottomWidth: 0,
		borderTopLeftRadius: 18,
		borderTopRightRadius: 18,
		paddingTop: 12,
		paddingBottom: 12,
	},
	modalHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingLeft: 20,
		paddingRight: 12,
		paddingBottom: 8,
	},
	modalHandle: {
		width: 28,
		height: 4,
		borderRadius: 2,
		alignSelf: 'center',
		marginBottom: 6,
	},
	modalTitle: {
		fontSize: 20,
		fontWeight: '700',
	},
	modalClose: {
		width: 40,
		height: 40,
		alignItems: 'center',
		justifyContent: 'center',
	},
	modalScroll: {
		flexShrink: 1,
	},
	modalContent: {
		paddingHorizontal: 20,
		paddingTop: 8,
		paddingBottom: 16,
		gap: 14,
	},
	modalActions: {
		flexDirection: 'row',
		justifyContent: 'space-evenly',
		borderTopWidth: StyleSheet.hairlineWidth,
		paddingTop: 8,
		paddingHorizontal: 12,
	},
	field: {
		gap: 8,
	},
	label: {
		fontSize: 14,
		fontWeight: '600',
	},
	inputFrame: {
		borderWidth: 1,
		borderRadius: 10,
	},
	input: {
		minHeight: 52,
		paddingHorizontal: 15,
		paddingVertical: 13,
		fontSize: 16,
	},
	notesInput: {
		minHeight: 112,
	},
});