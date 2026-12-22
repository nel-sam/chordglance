import { SongSections } from './enums';

export type ChordRoot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
export type ChordAccidental = '♯' | '♭';
export type ChordQuality = 'min' | 'maj' | 'add' | 'sus' | 'dim' | 'aug';
export type ChordExtension = '2' | '4' | '♭5' | '6' | '7' | '9' | '11' | '13';

export interface NoteName {
  root: ChordRoot;
  accidental?: ChordAccidental;
}

export interface Chord extends NoteName {
  quality?: ChordQuality;
  extension?: ChordExtension;
  /** Bass note of a slash chord or inversion, e.g. the G in C/G. */
  bass?: NoteName;
  /** Length in beats. Only set when the real timing is known; never guessed. */
  beats?: number;
}

export function formatNote(note: NoteName): string {
  return `${note.root}${note.accidental ?? ''}`;
}

export function formatChord(chord: Chord): string {
  const bass = chord.bass ? `/${formatNote(chord.bass)}` : '';
  return `${chord.root}${chord.accidental ?? ''}${chord.quality ?? ''}${chord.extension ?? ''}${bass}`;
}

export type KeyMode = 'major' | 'minor';

export interface SongKey extends NoteName {
  mode: KeyMode;
}

export interface TimeSignature {
  /** Beats per bar (the top number). */
  beats: number;
  /** Note value of one beat (the bottom number). */
  unit: number;
}

export type SongSourceType = 'bundled' | 'custom';

export interface Song {
  /** Stable ID. Bundled songs use IDs below FIRST_CUSTOM_SONG_ID. */
  id: number;
  name: string;
  artist: string;
  notes?: string;
  sections: SongSection[];
  originalKey?: SongKey;
  timeSignature?: TimeSignature;
  /** Beats per minute. */
  tempo?: number;
  /** Order in which sections are played. When absent, sections play in listed order. */
  arrangement?: ArrangementEntry[];
  sourceType: SongSourceType;
}

export interface SongSection {
  /** Stable ID, referenced by the arrangement. */
  id: string;
  /** Predefined section types this progression is used for, e.g. Verse and Intro. */
  label: SongSections[];
  /** A user-defined section type name (Pro). */
  customName?: string;
  notes?: string;
  chords: Chord[];
  /**
   * Number of chords in each bar, in order, e.g. [1, 2, 1] means
   * | C | Am F | G |. Only present when the bar lines are known.
   * Must add up to chords.length; otherwise it is ignored.
   */
  measures?: number[];
  /** How many times the progression is played through within the section. */
  repeat?: number;
}

export interface ArrangementEntry {
  sectionId: string;
  /** How many times the section is played at this point. Defaults to 1. */
  repeat?: number;
}

export const FIRST_CUSTOM_SONG_ID = 1000;

/** The bars of a section, or undefined when the section has no valid bar information. */
export function getMeasures(section: Pick<SongSection, 'chords' | 'measures'>): Chord[][] | undefined {
  const { measures, chords } = section;
  if (!measures || measures.length === 0) {
    return undefined;
  }
  if (!measures.every((count) => Number.isInteger(count) && count > 0)) {
    return undefined;
  }
  if (measures.reduce((sum, count) => sum + count, 0) !== chords.length) {
    return undefined;
  }

  const bars: Chord[][] = [];
  let start = 0;
  for (const count of measures) {
    bars.push(chords.slice(start, start + count));
    start += count;
  }
  return bars;
}

/** The arrangement to play, falling back to the listed section order. Ignores unknown section IDs. */
export function getArrangement(song: Pick<Song, 'sections' | 'arrangement'>): ArrangementEntry[] {
  const sectionIds = new Set(song.sections.map((section) => section.id));
  if (song.arrangement && song.arrangement.length > 0) {
    return song.arrangement.filter((entry) => sectionIds.has(entry.sectionId));
  }
  return song.sections.map((section) => ({ sectionId: section.id }));
}

export function hasExplicitArrangement(song: Pick<Song, 'sections' | 'arrangement'>): boolean {
  const sectionIds = new Set(song.sections.map((section) => section.id));
  return (song.arrangement ?? []).some((entry) => sectionIds.has(entry.sectionId));
}
