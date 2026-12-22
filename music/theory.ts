import {
  Chord,
  ChordQuality,
  ChordRoot,
  KeyMode,
  NoteName,
  Song,
  SongKey,
} from '../models/chords';

const LETTERS: ChordRoot[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL_PITCH: Record<ChordRoot, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];

export function mod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

export function accidentalOffset(note: NoteName): number {
  if (note.accidental === '♯') return 1;
  if (note.accidental === '♭') return -1;
  return 0;
}

/** 0 = C, 1 = C♯/D♭ … 11 = B. */
export function pitchClass(note: NoteName): number {
  return mod(NATURAL_PITCH[note.root] + accidentalOffset(note), 12);
}

export function sameNote(a: NoteName, b: NoteName): boolean {
  return a.root === b.root && (a.accidental ?? '') === (b.accidental ?? '');
}

/** Semitones from the tonic up to the note, 0–11. */
export function intervalFrom(tonic: NoteName, note: NoteName): number {
  return mod(pitchClass(note) - pitchClass(tonic), 12);
}

/**
 * A scale degree relative to the tonic's major scale. Chromatic notes are
 * written as flattened degrees (♭2 ♭3 ♭5 ♭6 ♭7), the usual Nashville convention.
 */
export interface Degree {
  degree: number;
  alteration: -1 | 0;
}

const DEGREE_BY_INTERVAL: Degree[] = [
  { degree: 1, alteration: 0 },
  { degree: 2, alteration: -1 },
  { degree: 2, alteration: 0 },
  { degree: 3, alteration: -1 },
  { degree: 3, alteration: 0 },
  { degree: 4, alteration: 0 },
  { degree: 5, alteration: -1 },
  { degree: 5, alteration: 0 },
  { degree: 6, alteration: -1 },
  { degree: 6, alteration: 0 },
  { degree: 7, alteration: -1 },
  { degree: 7, alteration: 0 },
];

export function degreeOfInterval(semitones: number): Degree {
  return DEGREE_BY_INTERVAL[mod(semitones, 12)];
}

/** Spell a scale degree from a tonic using the matching letter, or undefined if that needs a double accidental. */
function spellDegree(tonic: NoteName, { degree, alteration }: Degree): NoteName | undefined {
  const letter = LETTERS[(LETTERS.indexOf(tonic.root) + degree - 1) % 7];
  const target = mod(pitchClass(tonic) + MAJOR_SCALE[degree - 1] + alteration, 12);
  const difference = mod(target - NATURAL_PITCH[letter] + 6, 12) - 6;
  if (difference === 0) return { root: letter };
  if (difference === 1) return { root: letter, accidental: '♯' };
  if (difference === -1) return { root: letter, accidental: '♭' };
  return undefined;
}

const SHARP_SPELLINGS: NoteName[] = [
  { root: 'C' }, { root: 'C', accidental: '♯' }, { root: 'D' }, { root: 'D', accidental: '♯' },
  { root: 'E' }, { root: 'F' }, { root: 'F', accidental: '♯' }, { root: 'G' },
  { root: 'G', accidental: '♯' }, { root: 'A' }, { root: 'A', accidental: '♯' }, { root: 'B' },
];

const FLAT_SPELLINGS: NoteName[] = [
  { root: 'C' }, { root: 'D', accidental: '♭' }, { root: 'D' }, { root: 'E', accidental: '♭' },
  { root: 'E' }, { root: 'F' }, { root: 'G', accidental: '♭' }, { root: 'G' },
  { root: 'A', accidental: '♭' }, { root: 'A' }, { root: 'B', accidental: '♭' }, { root: 'B' },
];

export function spellPitch(pitch: number, preferFlats: boolean): NoteName {
  return { ...(preferFlats ? FLAT_SPELLINGS : SHARP_SPELLINGS)[mod(pitch, 12)] };
}

/** Whether a key's signature is written with flats. Minor keys follow their relative major. */
export function usesFlats(key: SongKey): boolean {
  const majorTonic = key.mode === 'major' ? key : spellDegree(key, { degree: 3, alteration: -1 }) ?? key;
  if (majorTonic.accidental) {
    return majorTonic.accidental === '♭';
  }
  return majorTonic.root === 'F';
}

/** Name a pitch as it functions in a key, e.g. pitch 10 in D major is C, in E♭ major it is D♭. */
export function spellInKey(pitch: number, key: SongKey): NoteName {
  const degree = degreeOfInterval(pitch - pitchClass(key));
  return spellDegree(key, degree) ?? spellPitch(pitch, usesFlats(key));
}

// One conventional name per key, used when transposing to a new key.
const MAJOR_KEY_NAMES: NoteName[] = [
  { root: 'C' }, { root: 'D', accidental: '♭' }, { root: 'D' }, { root: 'E', accidental: '♭' },
  { root: 'E' }, { root: 'F' }, { root: 'F', accidental: '♯' }, { root: 'G' },
  { root: 'A', accidental: '♭' }, { root: 'A' }, { root: 'B', accidental: '♭' }, { root: 'B' },
];

const MINOR_KEY_NAMES: NoteName[] = [
  { root: 'C' }, { root: 'C', accidental: '♯' }, { root: 'D' }, { root: 'E', accidental: '♭' },
  { root: 'E' }, { root: 'F' }, { root: 'F', accidental: '♯' }, { root: 'G' },
  { root: 'G', accidental: '♯' }, { root: 'A' }, { root: 'B', accidental: '♭' }, { root: 'B' },
];

export function keyForPitch(pitch: number, mode: KeyMode): SongKey {
  const names = mode === 'major' ? MAJOR_KEY_NAMES : MINOR_KEY_NAMES;
  return { ...names[mod(pitch, 12)], mode };
}

/** The twelve keys of a mode, starting from C. */
export function keysForMode(mode: KeyMode): SongKey[] {
  return Array.from({ length: 12 }, (_, pitch) => keyForPitch(pitch, mode));
}

export function formatKey(key: SongKey, minorSuffix = 'm'): string {
  return `${key.root}${key.accidental ?? ''}${key.mode === 'minor' ? minorSuffix : ''}`;
}

export function transposeKey(key: SongKey, semitones: number): SongKey {
  return keyForPitch(pitchClass(key) + semitones, key.mode);
}

/** Shortest signed distance between two keys' tonics, -5…+6. */
export function semitonesBetween(from: NoteName, to: NoteName): number {
  const up = intervalFrom(from, to);
  return up > 6 ? up - 12 : up;
}

function transposeNote(note: NoteName, semitones: number, toKey?: SongKey): NoteName {
  const pitch = pitchClass(note) + semitones;
  if (toKey) {
    return spellInKey(pitch, toKey);
  }
  // Without a key, keep the direction of the original spelling where there is one.
  if (note.accidental) {
    return spellPitch(pitch, note.accidental === '♭');
  }
  return spellPitch(pitch, [1, 3, 8, 10].includes(mod(pitch, 12)));
}

function withNote<T extends NoteName>(value: T, note: NoteName): T {
  const result = { ...value, root: note.root };
  if (note.accidental) {
    result.accidental = note.accidental;
  } else {
    delete result.accidental;
  }
  return result;
}

export function transposeChord(chord: Chord, semitones: number, toKey?: SongKey): Chord {
  const transposed = withNote(chord, transposeNote(chord, semitones, toKey));
  if (chord.bass) {
    transposed.bass = withNote(chord.bass, transposeNote(chord.bass, semitones, toKey));
  }
  return transposed;
}

/**
 * A transposed copy of a song. The original song is never modified.
 * With a key, chords are spelled to suit the new key; without one, sharps and flats follow the original spelling.
 */
export function transposeSong(song: Song, semitones: number): Song {
  const shift = mod(semitones, 12);
  if (shift === 0) {
    return song;
  }

  const toKey = song.originalKey ? transposeKey(song.originalKey, shift) : undefined;
  return {
    ...song,
    originalKey: toKey,
    sections: song.sections.map((section) => ({
      ...section,
      chords: section.chords.map((chord) => transposeChord(chord, shift, toKey)),
    })),
  };
}

const QUALITY_SYMBOLS: Record<ChordQuality, string> = {
  min: 'm',
  maj: 'maj',
  dim: '°',
  aug: '+',
  sus: 'sus',
  add: 'add',
};

function qualitySuffix(chord: Chord, symbols: Record<ChordQuality, string>): string {
  if (!chord.quality) return chord.extension ?? '';
  // A bare "maj" is just a major triad.
  if (chord.quality === 'maj' && !chord.extension) return '';
  return `${symbols[chord.quality]}${chord.extension ?? ''}`;
}

export function nashvilleDegree(note: NoteName, key: NoteName): string {
  const { degree, alteration } = degreeOfInterval(intervalFrom(key, note));
  return `${alteration < 0 ? '♭' : ''}${degree}`;
}

/**
 * Nashville number for a chord: the root's degree relative to the key's tonic, then the chord quality.
 * Minor keys count from their own tonic (Am F C G in A minor is 1m ♭6 ♭3 ♭7).
 */
export function toNashville(chord: Chord, key: NoteName): string {
  const bass = chord.bass ? `/${nashvilleDegree(chord.bass, key)}` : '';
  return `${nashvilleDegree(chord, key)}${qualitySuffix(chord, QUALITY_SYMBOLS)}${bass}`;
}

/** Chord symbol in lead-sheet style: Cm7, Fmaj7, B°7, G7/B. */
export function formatJazzChord(chord: Chord): string {
  const bass = chord.bass ? `/${chord.bass.root}${chord.bass.accidental ?? ''}` : '';
  return `${chord.root}${chord.accidental ?? ''}${qualitySuffix(chord, QUALITY_SYMBOLS)}${bass}`;
}
