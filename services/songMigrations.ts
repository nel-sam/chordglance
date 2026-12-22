import {
  ArrangementEntry,
  Chord,
  ChordAccidental,
  ChordExtension,
  ChordQuality,
  ChordRoot,
  NoteName,
  Song,
  SongKey,
  SongSection,
  TimeSignature,
} from '../models/chords';
import { SongSections } from '../models/enums';
import { isRecord } from './storage';

export const LIBRARY_VERSION = 1;

/** What is saved under the library storage key. */
export interface StoredLibrary {
  version: number;
  songs: Song[];
  /** Bundled song IDs already offered to this user, so deleted ones are not re-added. */
  knownBundledIds: number[];
  /** Section type names created by the user (Pro). */
  customSectionTypes: string[];
}

const ROOTS: ChordRoot[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const ACCIDENTALS: ChordAccidental[] = ['♯', '♭'];
const QUALITIES: ChordQuality[] = ['min', 'maj', 'add', 'sus', 'dim', 'aug'];
const EXTENSIONS: ChordExtension[] = ['2', '4', '♭5', '6', '7', '9', '11', '13'];
const SECTION_TYPES = Object.values(SongSections).filter((value): value is SongSections => typeof value === 'number');

function positiveInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined;
}

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
}

function sanitizeNote(value: unknown): NoteName | undefined {
  if (!isRecord(value) || !ROOTS.includes(value.root as ChordRoot)) {
    return undefined;
  }
  const note: NoteName = { root: value.root as ChordRoot };
  if (ACCIDENTALS.includes(value.accidental as ChordAccidental)) {
    note.accidental = value.accidental as ChordAccidental;
  }
  return note;
}

function sanitizeChord(value: unknown): Chord | undefined {
  const note = sanitizeNote(value);
  if (!note || !isRecord(value)) {
    return undefined;
  }
  const chord: Chord = { ...note };
  if (QUALITIES.includes(value.quality as ChordQuality)) chord.quality = value.quality as ChordQuality;
  if (EXTENSIONS.includes(value.extension as ChordExtension)) chord.extension = value.extension as ChordExtension;
  const bass = sanitizeNote(value.bass);
  if (bass) chord.bass = bass;
  const beats = typeof value.beats === 'number' && value.beats > 0 ? value.beats : undefined;
  if (beats) chord.beats = beats;
  return chord;
}

function sanitizeKey(value: unknown): SongKey | undefined {
  const note = sanitizeNote(value);
  if (!note || !isRecord(value) || (value.mode !== 'major' && value.mode !== 'minor')) {
    return undefined;
  }
  return { ...note, mode: value.mode };
}

function sanitizeTimeSignature(value: unknown): TimeSignature | undefined {
  if (!isRecord(value)) return undefined;
  const beats = positiveInteger(value.beats);
  const unit = positiveInteger(value.unit);
  return beats && unit ? { beats, unit } : undefined;
}

function sanitizeSection(value: unknown, songId: number, index: number, usedIds: Set<string>): SongSection | undefined {
  if (!isRecord(value) || !Array.isArray(value.chords)) {
    return undefined;
  }

  // Legacy sections had no ID; derive a stable one from the song and position.
  let id = optionalText(value.id) ?? `${songId}-s${index + 1}`;
  while (usedIds.has(id)) {
    id = `${id}-${index + 1}`;
  }
  usedIds.add(id);

  const labels = Array.isArray(value.label) ? value.label : [];
  const section: SongSection = {
    id,
    label: labels.filter((label): label is SongSections => SECTION_TYPES.includes(label as SongSections)),
    chords: value.chords.map(sanitizeChord).filter((chord): chord is Chord => chord !== undefined),
  };
  const customName = optionalText(value.customName);
  if (customName) section.customName = customName.trim();
  const notes = optionalText(value.notes);
  if (notes) section.notes = notes;
  // Bar counts are kept even when they no longer fit the chords; the views ignore invalid ones.
  if (Array.isArray(value.measures) && value.measures.every((count) => positiveInteger(count))) {
    section.measures = value.measures as number[];
  }
  const repeat = positiveInteger(value.repeat);
  if (repeat && repeat > 1) section.repeat = repeat;
  return section;
}

export function sanitizeSong(value: unknown, bundledIds: ReadonlySet<number>): Song | undefined {
  if (!isRecord(value) || typeof value.id !== 'number' || !Number.isFinite(value.id)) {
    return undefined;
  }
  const id = value.id;
  const usedIds = new Set<string>();
  const sections = (Array.isArray(value.sections) ? value.sections : [])
    .map((section, index) => sanitizeSection(section, id, index, usedIds))
    .filter((section): section is SongSection => section !== undefined);

  const song: Song = {
    id,
    name: typeof value.name === 'string' ? value.name : '',
    artist: typeof value.artist === 'string' ? value.artist : '',
    sections,
    sourceType:
      value.sourceType === 'bundled' || value.sourceType === 'custom'
        ? value.sourceType
        : bundledIds.has(id) ? 'bundled' : 'custom',
  };

  const notes = optionalText(value.notes);
  if (notes) song.notes = notes;
  const key = sanitizeKey(value.originalKey);
  if (key) song.originalKey = key;
  const timeSignature = sanitizeTimeSignature(value.timeSignature);
  if (timeSignature) song.timeSignature = timeSignature;
  const tempo = positiveInteger(value.tempo);
  if (tempo) song.tempo = tempo;

  if (Array.isArray(value.arrangement)) {
    const sectionIds = new Set(sections.map((section) => section.id));
    const arrangement = value.arrangement
      .filter((entry): entry is Record<string, unknown> => isRecord(entry) && sectionIds.has(entry.sectionId as string))
      .map((entry) => {
        const result: ArrangementEntry = { sectionId: entry.sectionId as string };
        const repeat = positiveInteger(entry.repeat);
        if (repeat && repeat > 1) result.repeat = repeat;
        return result;
      });
    if (arrangement.length > 0) song.arrangement = arrangement;
  }

  return song;
}

export function cloneSong(song: Song): Song {
  return JSON.parse(JSON.stringify(song)) as Song;
}

/**
 * Bring whatever is stored up to the current library format.
 *
 * - Nothing stored: start with the bundled songs.
 * - Version 0 (a bare array of songs, the shape the app used before it saved anything):
 *   keep every song, give sections stable IDs and mark bundled songs by ID.
 * - Version 1: validate.
 *
 * Bundled songs added by an app update are appended; ones the user deleted stay deleted.
 */
export function migrateLibrary(stored: unknown, bundledSongs: readonly Song[]): StoredLibrary {
  const bundledIds = new Set(bundledSongs.map((song) => song.id));

  let rawSongs: unknown[];
  let knownBundledIds: number[] = [];
  let customSectionTypes: string[] = [];

  if (stored === undefined || stored === null) {
    rawSongs = [];
  } else if (Array.isArray(stored)) {
    rawSongs = stored;
    // A legacy library already reflects the bundled songs the user kept.
    knownBundledIds = stored
      .filter(isRecord)
      .map((song) => song.id)
      .filter((id): id is number => typeof id === 'number' && bundledIds.has(id));
  } else if (isRecord(stored)) {
    rawSongs = Array.isArray(stored.songs) ? stored.songs : [];
    knownBundledIds = Array.isArray(stored.knownBundledIds)
      ? stored.knownBundledIds.filter((id): id is number => typeof id === 'number')
      : [];
    customSectionTypes = Array.isArray(stored.customSectionTypes)
      ? stored.customSectionTypes.filter((name): name is string => typeof name === 'string' && name.trim().length > 0)
      : [];
  } else {
    rawSongs = [];
  }

  const songs: Song[] = [];
  const seenIds = new Set<number>();
  for (const raw of rawSongs) {
    const song = sanitizeSong(raw, bundledIds);
    if (song && !seenIds.has(song.id)) {
      seenIds.add(song.id);
      songs.push(song);
    }
  }

  const known = new Set(knownBundledIds);
  for (const bundled of bundledSongs) {
    if (!known.has(bundled.id) && !seenIds.has(bundled.id)) {
      songs.push(cloneSong(bundled));
      seenIds.add(bundled.id);
    }
    known.add(bundled.id);
  }

  return {
    version: LIBRARY_VERSION,
    songs,
    knownBundledIds: [...known],
    customSectionTypes: [...new Set(customSectionTypes.map((name) => name.trim()))],
  };
}
