import { describe, expect, it } from '@jest/globals';

import { SongSections } from '../../models/enums';
import { parseChordSheet, readChord } from '../chordSheet';

let counter = 0;
const newId = () => `s${++counter}`;
const parse = (text: string) => {
  counter = 0;
  return parseChordSheet(text, newId);
};

describe('readChord', () => {
  it.each([
    ['C', { root: 'C' }],
    ['F#m', { root: 'F', accidental: '♯', quality: 'min' }],
    ['Bb7', { root: 'B', accidental: '♭', extension: '7' }],
    ['Ebmaj7', { root: 'E', accidental: '♭', quality: 'maj', extension: '7' }],
    ['Am7', { root: 'A', quality: 'min', extension: '7' }],
    ['Dsus', { root: 'D', quality: 'sus', extension: '4' }],
    ['Dsus2', { root: 'D', quality: 'sus', extension: '2' }],
    ['Cadd9', { root: 'C', quality: 'add', extension: '9' }],
    ['Bdim', { root: 'B', quality: 'dim' }],
    ['G+', { root: 'G', quality: 'aug' }],
    ['C/G', { root: 'C', bass: { root: 'G' } }],
    ['D/F#', { root: 'D', bass: { root: 'F', accidental: '♯' } }],
    ['C♯m7', { root: 'C', accidental: '♯', quality: 'min', extension: '7' }],
  ])('reads %s', (token, chord) => {
    expect(readChord(token)).toEqual({ chord, simplified: false });
  });

  it('simplifies chords the app cannot show exactly, and says so', () => {
    expect(readChord('E5')).toEqual({ chord: { root: 'E' }, simplified: true });
    expect(readChord('Bm7b5')).toEqual({ chord: { root: 'B', quality: 'min', extension: '7' }, simplified: true });
  });

  it.each(['Hello', 'Am I', 'H', 'Cx', 'a', ''])('rejects %p', (token) => {
    expect(readChord(token)).toBeUndefined();
  });
});

describe('parseChordSheet', () => {
  it('reads a website-style sheet: title, artist, key, headings, chords over lyrics', () => {
    const song = parse(`House of the Rising Sun - Traditional
Key: Am

[Intro]
Am  C  D  F

[Verse 1]
Am       C          D           F
There is a house in New Orleans
Am      C       E
They call the Rising Sun

[Chorus]
Am  C  D  F
`);
    expect(song.name).toBe('House of the Rising Sun');
    expect(song.artist).toBe('Traditional');
    expect(song.key).toEqual({ root: 'A', mode: 'minor' });
    expect(song.sections.map((section) => section.label)).toEqual([[SongSections.Intro], [SongSections.Verse], [SongSections.Chorus]]);
    expect(song.sections[1].chords.map((chord) => chord.root)).toEqual(['A', 'C', 'D', 'F', 'A', 'C', 'E']);
    // No bar lines were drawn, so none are made up.
    expect(song.sections.every((section) => section.measures === undefined)).toBe(true);
    expect(song.simplified).toBe(0);
  });

  it('keeps bar lines when the sheet draws them, with % repeating the bar before', () => {
    const song = parse(`Verse:
| G | C D | % | Em |`);
    expect(song.sections[0].measures).toEqual([1, 2, 2, 1]);
    expect(song.sections[0].chords.map((chord) => chord.root)).toEqual(['G', 'C', 'D', 'C', 'D', 'E']);
  });

  it('plays a section again when it is named again without chords, or repeated with xN', () => {
    const song = parse(`Verse
G C
Chorus x2
D G
Verse 2
G C
Chorus`);
    expect(song.sections).toHaveLength(2);
    expect(song.arrangement).toEqual([
      { sectionId: 's1' },
      { sectionId: 's2', repeat: 2 },
      { sectionId: 's1' },
      { sectionId: 's2' },
    ]);
  });

  it('leaves out the arrangement when sections play once each in order', () => {
    const song = parse(`Verse
G C
Chorus
D G`);
    expect(song.arrangement).toBeUndefined();
  });

  it('reads a heading and its chords on one line', () => {
    const song = parse(`Verse 1: Am G C
[Chorus] | F | G |`);
    expect(song.sections[0]).toMatchObject({ label: [SongSections.Verse] });
    expect(song.sections[0].chords).toHaveLength(3);
    expect(song.sections[1]).toMatchObject({ label: [SongSections.Chorus], measures: [1, 1] });
  });

  it('reads ChordPro, including inline chords', () => {
    const song = parse(`{title: Amazing Grace}
{artist: John Newton}
{key: G}
{start_of_verse}
A[G]mazing [G7]grace, how [C]sweet the [G]sound
{start_of_chorus}
[D]Oh [G]yes`);
    expect(song).toMatchObject({ name: 'Amazing Grace', artist: 'John Newton', key: { root: 'G', mode: 'major' } });
    expect(song.sections.map((section) => section.label)).toEqual([[SongSections.Verse], [SongSections.Chorus]]);
    expect(song.sections[0].chords).toEqual([{ root: 'G' }, { root: 'G', extension: '7' }, { root: 'C' }, { root: 'G' }]);
  });

  it('puts chords before any heading in a section with no type', () => {
    const song = parse('Am G F E');
    expect(song.sections).toHaveLength(1);
    expect(song.sections[0].label).toEqual([]);
  });

  it('keeps an unknown heading as the section note', () => {
    const song = parse(`[Breakdown]
Em D`);
    expect(song.sections[0]).toMatchObject({ label: [], notes: 'Breakdown' });
  });

  it('ignores lyric lines, even ones that start with a chord letter', () => {
    const song = parse(`Verse
C       G
A long time ago
Am I the only one`);
    expect(song.sections[0].chords).toEqual([{ root: 'C' }, { root: 'G' }]);
  });

  it('divides a sheet without headings at blank lines, typing chord-only parts by position', () => {
    const song = parse(`TRUE LOVE - Some Artist
Capo: 2nd fret
Tuning: E A D G B E

C   G   Am   F

C        G
first sung line
Am       F
second sung line

F    G    C    Am
chorus line
F    G    C
another chorus line

C   G   Am   F

C        G
first sung line
Am       F
second sung line

F    G    C    Am
chorus line
F    G    C
another chorus line

F  G  C
`);
    expect(song.name).toBe('TRUE LOVE');
    expect(song.sections.map((section) => section.label)).toEqual([
      [SongSections.Intro],
      [],
      [],
      [SongSections.Outro],
    ]);
    expect(song.sections[1].chords.map((chord) => chord.root)).toEqual(['C', 'G', 'A', 'F']);
    // The repeated intro riff in the middle is the same section played again.
    expect(song.arrangement?.map((entry) => entry.sectionId)).toEqual(['s1', 's2', 's3', 's1', 's2', 's3', 's4']);
  });

  it('types a chord-only part between sung parts as instrumental', () => {
    const song = parse(`G C
sung

Em D Em D

G C
sung`);
    expect(song.sections.map((section) => section.label)).toEqual([[], [SongSections.Instrumental]]);
  });

  it('does not divide at blank lines when the sheet has headings', () => {
    const song = parse(`[Verse]
G C

D G

[Chorus]
Em D`);
    expect(song.sections).toHaveLength(2);
    expect(song.sections[0].chords).toHaveLength(4);
  });

  it('reads Japanese section names', () => {
    const song = parse(`イントロ
C G
Aメロ
Am F
Bメロ
Dm G
サビ
F G C`);
    expect(song.sections.map((section) => section.label)).toEqual([
      [SongSections.Intro],
      [SongSections.Verse],
      [SongSections.PreChorus],
      [SongSections.Chorus],
    ]);
  });

  it('counts simplified chords', () => {
    expect(parse('E5 A5 Bm7b5').simplified).toBe(3);
  });

  it('finds nothing in plain text', () => {
    const song = parse('Just some words\nwith no chords at all');
    expect(song.sections).toEqual([]);
  });
});
