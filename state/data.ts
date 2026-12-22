import { Song } from '../models/chords';
import { SongSections } from '../models/enums';

/**
 * Songs shipped with the app. They are copied into the user's library on first launch
 * (and when an update adds new ones). Keep IDs stable and below FIRST_CUSTOM_SONG_ID.
 * Only add timing (bars, beats, time signature, tempo) when it is actually known.
 */
export const bundledSongs: readonly Song[] = [
  {
    id: 1,
    name: 'Polly',
    artist: 'Nirvana',
    sourceType: 'bundled',
    originalKey: { root: 'E', mode: 'minor' },
    sections: [
      {
        id: 'polly-verse',
        label: [
          SongSections.Verse,
          SongSections.Intro,
          SongSections.Instrumental,
        ],
        chords: [
          { root: 'E', quality: 'min' },
          { root: 'G' },
          { root: 'D' },
          { root: 'C' },
        ],
      },
      {
        id: 'polly-chorus',
        label: [SongSections.Chorus],
        chords: [
          { root: 'D' },
          { root: 'C' },
          { root: 'G' },
          { root: 'B', accidental: '♭' },
        ],
      },
      {
        id: 'polly-outro',
        label: [SongSections.Outro],
        chords: [{ root: 'E' }],
      },
    ]
  },
  {
    id: 2,
    name: 'Creep',
    artist: 'Radiohead',
    sourceType: 'bundled',
    originalKey: { root: 'G', mode: 'major' },
    sections: [
      {
        // The whole song, chorus and bridge included, is this one progression.
        id: 'creep-verse',
        label: [
          SongSections.Verse,
          SongSections.Intro,
          SongSections.Chorus,
          SongSections.Bridge,
        ],
        chords: [
          { root: 'G' },
          { root: 'B' },
          { root: 'C' },
          { root: 'C', quality: 'min' },
        ],
      },
      {
        // The last line resolves to G.
        id: 'creep-outro',
        label: [SongSections.Outro],
        chords: [{ root: 'G' }],
      },
    ]
  },
  {
    id: 3,
    name: 'Amazing Grace',
    artist: 'Traditional',
    sourceType: 'bundled',
    originalKey: { root: 'G', mode: 'major' },
    timeSignature: { beats: 3, unit: 4 },
    sections: [
      {
        id: 'amazing-grace-verse',
        label: [SongSections.Verse],
        chords: [
          { root: 'G' }, { root: 'G' }, { root: 'C' }, { root: 'G' },
          { root: 'G' }, { root: 'G' }, { root: 'D' }, { root: 'D' },
          { root: 'G' }, { root: 'G' }, { root: 'C' }, { root: 'G' },
          { root: 'G' }, { root: 'D' }, { root: 'G' }, { root: 'G' },
        ],
        measures: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      },
    ],
    arrangement: [{ sectionId: 'amazing-grace-verse', repeat: 3 }],
  },
  {
    id: 4,
    name: '12-Bar Blues in A',
    artist: 'Traditional',
    sourceType: 'bundled',
    originalKey: { root: 'A', mode: 'major' },
    timeSignature: { beats: 4, unit: 4 },
    notes: 'Quick-change blues. The last bar of each chorus is the turnaround.',
    sections: [
      {
        id: 'blues-intro',
        label: [SongSections.Intro],
        chords: [
          { root: 'E', extension: '7' },
          { root: 'D', extension: '7' },
          { root: 'A', extension: '7' },
          { root: 'A', extension: '7', beats: 2 },
          { root: 'E', extension: '7', beats: 2 },
        ],
        measures: [1, 1, 1, 2],
      },
      {
        id: 'blues-chorus',
        label: [SongSections.Verse, SongSections.Solo],
        chords: [
          { root: 'A', extension: '7' },
          { root: 'D', extension: '7' },
          { root: 'A', extension: '7' },
          { root: 'A', extension: '7' },
          { root: 'D', extension: '7' },
          { root: 'D', extension: '7' },
          { root: 'A', extension: '7' },
          { root: 'A', extension: '7' },
          { root: 'E', extension: '7' },
          { root: 'D', extension: '7' },
          { root: 'A', extension: '7' },
          { root: 'A', extension: '7', beats: 2 },
          { root: 'E', extension: '7', beats: 2 },
        ],
        measures: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
      },
      {
        id: 'blues-outro',
        label: [SongSections.Outro],
        chords: [
          { root: 'E', extension: '7' },
          { root: 'D', extension: '7' },
          { root: 'A', extension: '7' },
        ],
        measures: [1, 1, 1],
      },
    ],
    arrangement: [
      { sectionId: 'blues-intro' },
      { sectionId: 'blues-chorus', repeat: 4 },
      { sectionId: 'blues-outro' },
    ],
  },
];
