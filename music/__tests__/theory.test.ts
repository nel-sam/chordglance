import { describe, expect, it } from '@jest/globals';
import { Chord, formatChord, Song, SongKey } from '../../models/chords';
import {
  formatJazzChord,
  formatKey,
  keyForPitch,
  keysForMode,
  pitchClass,
  semitonesBetween,
  spellInKey,
  toNashville,
  transposeChord,
  transposeKey,
  transposeSong,
  usesFlats,
} from '../theory';

const G: SongKey = { root: 'G', mode: 'major' };
const C: SongKey = { root: 'C', mode: 'major' };

function chords(song: Song) {
  return song.sections.flatMap((section) => section.chords.map(formatChord));
}

describe('pitchClass', () => {
  it('maps naturals and accidentals', () => {
    expect(pitchClass({ root: 'C' })).toBe(0);
    expect(pitchClass({ root: 'C', accidental: '♯' })).toBe(1);
    expect(pitchClass({ root: 'D', accidental: '♭' })).toBe(1);
    expect(pitchClass({ root: 'B', accidental: '♯' })).toBe(0);
    expect(pitchClass({ root: 'C', accidental: '♭' })).toBe(11);
  });
});

describe('toNashville', () => {
  it.each<[Chord, string]>([
    [{ root: 'G' }, '1'],
    [{ root: 'C' }, '4'],
    [{ root: 'D' }, '5'],
    [{ root: 'E', quality: 'min' }, '6m'],
    [{ root: 'A', quality: 'min' }, '2m'],
    [{ root: 'G', quality: 'maj', extension: '7' }, '1maj7'],
    [{ root: 'A', quality: 'min', extension: '7' }, '2m7'],
    [{ root: 'D', extension: '7' }, '57'],
    [{ root: 'C', bass: { root: 'G' } }, '4/1'],
    [{ root: 'D', bass: { root: 'F', accidental: '♯' } }, '5/7'],
  ])('converts %o in G major to %s', (chord, expected) => {
    expect(toNashville(chord, G)).toBe(expected);
  });

  it('writes chromatic roots as flattened degrees', () => {
    expect(toNashville({ root: 'B', accidental: '♭' }, C)).toBe('♭7');
    expect(toNashville({ root: 'E', accidental: '♭' }, C)).toBe('♭3');
    expect(toNashville({ root: 'A', accidental: '♭' }, C)).toBe('♭6');
    expect(toNashville({ root: 'F', accidental: '♯', quality: 'dim' }, C)).toBe('♭5°');
  });

  it('treats enharmonic spellings the same way', () => {
    expect(toNashville({ root: 'A', accidental: '♯' }, C)).toBe(toNashville({ root: 'B', accidental: '♭' }, C));
    expect(toNashville({ root: 'B', accidental: '♯' }, G)).toBe('4');
  });

  it('keeps diminished, augmented, suspended and added-tone qualities', () => {
    expect(toNashville({ root: 'F', accidental: '♯', quality: 'dim', extension: '7' }, G)).toBe('7°7');
    expect(toNashville({ root: 'D', quality: 'aug' }, G)).toBe('5+');
    expect(toNashville({ root: 'D', quality: 'sus', extension: '4' }, G)).toBe('5sus4');
    expect(toNashville({ root: 'C', quality: 'add', extension: '9' }, G)).toBe('4add9');
    expect(toNashville({ root: 'A', quality: 'min', extension: '11' }, G)).toBe('2m11');
  });

  it('drops a bare "maj" because it is just a major triad', () => {
    expect(toNashville({ root: 'C', quality: 'maj' }, G)).toBe('4');
  });

  it('counts minor keys from their own tonic', () => {
    const aMinor: SongKey = { root: 'A', mode: 'minor' };
    const progression: Chord[] = [
      { root: 'A', quality: 'min' },
      { root: 'F' },
      { root: 'C' },
      { root: 'G' },
      { root: 'E', extension: '7' },
    ];
    expect(progression.map((chord) => toNashville(chord, aMinor))).toEqual(['1m', '♭6', '♭3', '♭7', '57']);
  });

  it('works in flat keys', () => {
    const bFlat: SongKey = { root: 'B', accidental: '♭', mode: 'major' };
    expect(toNashville({ root: 'E', accidental: '♭' }, bFlat)).toBe('4');
    expect(toNashville({ root: 'G', quality: 'min' }, bFlat)).toBe('6m');
    expect(toNashville({ root: 'F', extension: '7', bass: { root: 'A' } }, bFlat)).toBe('57/7');
  });
});

describe('spelling', () => {
  it('knows which keys use flats', () => {
    expect(usesFlats({ root: 'F', mode: 'major' })).toBe(true);
    expect(usesFlats({ root: 'E', accidental: '♭', mode: 'major' })).toBe(true);
    expect(usesFlats({ root: 'D', mode: 'minor' })).toBe(true);
    expect(usesFlats({ root: 'G', mode: 'major' })).toBe(false);
    expect(usesFlats({ root: 'E', mode: 'minor' })).toBe(false);
    expect(usesFlats({ root: 'C', mode: 'major' })).toBe(false);
  });

  it('spells notes by their function in the key', () => {
    // Pitch 10 is the flat seventh of C (B♭) but the fourth of F (B♭) and the sixth of D♭ major (B♭).
    expect(spellInKey(10, C)).toEqual({ root: 'B', accidental: '♭' });
    // The third of E major is G♯, not A♭.
    expect(spellInKey(8, { root: 'E', mode: 'major' })).toEqual({ root: 'G', accidental: '♯' });
    // The fourth of G♭ major is C♭.
    expect(spellInKey(11, { root: 'G', accidental: '♭', mode: 'major' })).toEqual({ root: 'C', accidental: '♭' });
  });

  it('falls back to the key signature when the function needs a double accidental', () => {
    // ♭5 of D♭ would be A𝄫; use G instead.
    expect(spellInKey(7, { root: 'D', accidental: '♭', mode: 'major' })).toEqual({ root: 'G' });
  });
});

describe('keys', () => {
  it('lists twelve conventional keys per mode', () => {
    expect(keysForMode('major').map((key) => formatKey(key))).toEqual([
      'C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B',
    ]);
    expect(keysForMode('minor').map((key) => formatKey(key))).toEqual([
      'Cm', 'C♯m', 'Dm', 'E♭m', 'Em', 'Fm', 'F♯m', 'Gm', 'G♯m', 'Am', 'B♭m', 'Bm',
    ]);
  });

  it('transposes keys and measures the distance between them', () => {
    expect(transposeKey(G, 2)).toEqual({ root: 'A', mode: 'major' });
    expect(transposeKey(G, -1)).toEqual({ root: 'F', accidental: '♯', mode: 'major' });
    expect(keyForPitch(13, 'major')).toEqual({ root: 'D', accidental: '♭', mode: 'major' });
    expect(semitonesBetween(G, { root: 'A' })).toBe(2);
    expect(semitonesBetween(G, { root: 'E' })).toBe(-3);
    expect(semitonesBetween(C, { root: 'F', accidental: '♯' })).toBe(6);
  });
});

describe('transposeChord', () => {
  it('moves the root and the bass, keeping quality, extension and beats', () => {
    const chord: Chord = { root: 'C', quality: 'maj', extension: '7', bass: { root: 'G' }, beats: 2 };
    expect(transposeChord(chord, 2, { root: 'D', mode: 'major' })).toEqual({
      root: 'D', quality: 'maj', extension: '7', bass: { root: 'A' }, beats: 2,
    });
  });

  it('keeps the original sharp or flat direction when there is no key', () => {
    expect(transposeChord({ root: 'B', accidental: '♭' }, 2)).toEqual({ root: 'C' });
    expect(transposeChord({ root: 'C' }, 1)).toEqual({ root: 'D', accidental: '♭' });
    expect(transposeChord({ root: 'F', accidental: '♯' }, 2)).toEqual({ root: 'G', accidental: '♯' });
    expect(transposeChord({ root: 'E' }, 2)).toEqual({ root: 'F', accidental: '♯' });
  });
});

describe('transposeSong', () => {
  const song: Song = {
    id: 1,
    name: 'Test',
    artist: 'Tester',
    sourceType: 'custom',
    originalKey: G,
    sections: [
      {
        id: 'a',
        label: [],
        chords: [
          { root: 'G', quality: 'maj', extension: '7' },
          { root: 'A', quality: 'min', extension: '7' },
          { root: 'D', extension: '7' },
          { root: 'C', bass: { root: 'G' } },
          { root: 'B', accidental: '♭', quality: 'dim' },
          { root: 'E', quality: 'sus', extension: '4' },
        ],
        measures: [1, 2, 1, 2],
      },
    ],
  };

  it('returns the same song when not shifted', () => {
    expect(transposeSong(song, 0)).toBe(song);
    expect(transposeSong(song, 12)).toBe(song);
  });

  it('transposes every chord and the key without changing the original', () => {
    const snapshot = JSON.stringify(song);
    const up = transposeSong(song, 2);
    expect(up.originalKey).toEqual({ root: 'A', mode: 'major' });
    expect(chords(up)).toEqual(['Amaj7', 'Bmin7', 'E7', 'D/A', 'Cdim', 'F♯sus4']);
    expect(up.sections[0].measures).toEqual([1, 2, 1, 2]);
    expect(JSON.stringify(song)).toBe(snapshot);
  });

  it('spells chords for flat keys when moving into one', () => {
    const toF = transposeSong(song, -2);
    expect(formatKey(toF.originalKey!)).toBe('F');
    expect(chords(toF)).toEqual(['Fmaj7', 'Gmin7', 'C7', 'B♭/F', 'A♭dim', 'Dsus4']);
  });

  it('gives the same Nashville numbers before and after transposing', () => {
    const transposed = transposeSong(song, 5);
    const before = song.sections[0].chords.map((chord) => toNashville(chord, song.originalKey!));
    const after = transposed.sections[0].chords.map((chord) => toNashville(chord, transposed.originalKey!));
    expect(after).toEqual(before);
  });

  it('transposes songs without a key', () => {
    const keyless = { ...song, originalKey: undefined };
    const result = transposeSong(keyless, 1);
    expect(result.originalKey).toBeUndefined();
    expect(chords(result)[0]).toBe('A♭maj7');
  });
});

describe('formatJazzChord', () => {
  it('uses lead-sheet symbols', () => {
    expect(formatJazzChord({ root: 'A', quality: 'min', extension: '7' })).toBe('Am7');
    expect(formatJazzChord({ root: 'G', quality: 'maj', extension: '7' })).toBe('Gmaj7');
    expect(formatJazzChord({ root: 'B', quality: 'dim', extension: '7' })).toBe('B°7');
    expect(formatJazzChord({ root: 'C', quality: 'aug' })).toBe('C+');
    expect(formatJazzChord({ root: 'D', extension: '7', bass: { root: 'F', accidental: '♯' } })).toBe('D7/F♯');
    expect(formatJazzChord({ root: 'E', accidental: '♭', quality: 'maj' })).toBe('E♭');
  });
});
