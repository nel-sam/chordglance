import { describe, expect, it } from '@jest/globals';
import { Song } from '../../models/chords';
import { SongSections } from '../../models/enums';
import { bundledSongs } from '../../state/data';
import { migrateLibrary } from '../songMigrations';

const bundled: Song[] = [
  {
    id: 1,
    name: 'Bundled One',
    artist: 'A',
    sourceType: 'bundled',
    sections: [{ id: 'one-verse', label: [SongSections.Verse], chords: [{ root: 'C' }] }],
  },
  {
    id: 2,
    name: 'Bundled Two',
    artist: 'B',
    sourceType: 'bundled',
    sections: [{ id: 'two-verse', label: [SongSections.Verse], chords: [{ root: 'D' }] }],
  },
];

describe('migrateLibrary', () => {
  it('starts a new library with the bundled songs', () => {
    const library = migrateLibrary(undefined, bundled);
    expect(library.version).toBe(1);
    expect(library.songs.map((song) => song.id)).toEqual([1, 2]);
    expect(library.knownBundledIds).toEqual([1, 2]);
    // The bundled definitions are copied, not shared.
    expect(library.songs[0]).not.toBe(bundled[0]);
  });

  it('upgrades the legacy shape (an array of songs without section IDs)', () => {
    const legacy = [
      {
        id: 1,
        name: 'Old Song (edited)',
        artist: 'Traditional',
        sections: [
          { label: [SongSections.Verse, SongSections.Intro], chords: [{ root: 'E', quality: 'min' }, { root: 'G' }] },
          { label: [SongSections.Chorus], notes: 'loud', chords: [{ root: 'D' }] },
        ],
      },
      { id: 3, name: 'My Song', artist: 'Me', notes: 'mine', sections: [{ label: [SongSections.Verse], chords: [{ root: 'A' }] }] },
    ];

    const library = migrateLibrary(legacy, bundled);
    const [edited, mine, two] = library.songs;

    expect(edited).toEqual({
      id: 1,
      name: 'Old Song (edited)',
      artist: 'Traditional',
      sourceType: 'bundled',
      sections: [
        { id: '1-s1', label: [SongSections.Verse, SongSections.Intro], chords: [{ root: 'E', quality: 'min' }, { root: 'G' }] },
        { id: '1-s2', label: [SongSections.Chorus], notes: 'loud', chords: [{ root: 'D' }] },
      ],
    });
    expect(mine).toMatchObject({ id: 3, sourceType: 'custom', notes: 'mine' });
    // No timing information is invented.
    expect(mine.timeSignature).toBeUndefined();
    expect(mine.sections[0].measures).toBeUndefined();
    expect(mine.sections[0].chords[0].beats).toBeUndefined();
    // Bundled song 2 was not in the legacy library, so it is offered now.
    expect(two.id).toBe(2);
  });

  it('keeps section IDs stable across loads', () => {
    const once = migrateLibrary([{ id: 5, name: 'x', artist: 'y', sections: [{ label: [], chords: [] }] }], bundled);
    const twice = migrateLibrary(once, bundled);
    expect(twice.songs.find((song) => song.id === 5)!.sections[0].id).toBe('5-s1');
  });

  it('does not bring back bundled songs the user deleted', () => {
    const stored = { version: 1, songs: [], knownBundledIds: [1, 2], customSectionTypes: [] };
    expect(migrateLibrary(stored, bundled).songs).toEqual([]);
  });

  it('adds bundled songs that a new app version ships', () => {
    const stored = { version: 1, songs: [bundled[0]], knownBundledIds: [1], customSectionTypes: [] };
    const library = migrateLibrary(stored, bundled);
    expect(library.songs.map((song) => song.id)).toEqual([1, 2]);
    expect(library.knownBundledIds).toEqual([1, 2]);
  });

  it('keeps the user\'s edits to a bundled song', () => {
    const edited = { ...bundled[0], name: 'Renamed' };
    const library = migrateLibrary({ version: 1, songs: [edited], knownBundledIds: [1, 2] }, bundled);
    expect(library.songs[0].name).toBe('Renamed');
  });

  it('drops broken entries but keeps the rest', () => {
    const stored = {
      version: 1,
      songs: [
        null,
        { name: 'no id' },
        {
          id: 1000,
          name: 'Good',
          artist: 'Me',
          sourceType: 'custom',
          originalKey: { root: 'H', mode: 'major' },
          sections: [
            { id: 'a', label: [SongSections.Verse, 99], chords: [{ root: 'C' }, { root: 'X' }, { root: 'G', bass: { root: 'B' } }] },
          ],
          arrangement: [{ sectionId: 'a', repeat: 2 }, { sectionId: 'missing' }],
        },
        { id: 1000, name: 'Duplicate', artist: 'Me', sections: [] },
      ],
      knownBundledIds: [1, 2],
      customSectionTypes: ['Breakdown', '', 'Breakdown', 42],
    };
    const library = migrateLibrary(stored, bundled);
    expect(library.songs).toHaveLength(1);
    const song = library.songs[0];
    expect(song.name).toBe('Good');
    expect(song.originalKey).toBeUndefined();
    expect(song.sections[0].label).toEqual([SongSections.Verse]);
    expect(song.sections[0].chords).toEqual([{ root: 'C' }, { root: 'G', bass: { root: 'B' } }]);
    expect(song.arrangement).toEqual([{ sectionId: 'a', repeat: 2 }]);
    expect(library.customSectionTypes).toEqual(['Breakdown']);
  });

  it('keeps timing information that is present', () => {
    const library = migrateLibrary(undefined, bundledSongs);
    const blues = library.songs.find((song) => song.id === 4)!;
    expect(blues.timeSignature).toEqual({ beats: 4, unit: 4 });
    expect(blues.sections[1].measures).toHaveLength(12);
    expect(blues.sections[1].chords[11].beats).toBe(2);
  });

  it('accepts the app\'s bundled songs unchanged', () => {
    const library = migrateLibrary(undefined, bundledSongs);
    expect(library.songs).toEqual(bundledSongs);
  });
});
