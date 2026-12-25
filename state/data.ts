import { Song } from '../models/chords';
import { SongSections } from '../models/enums';

/**
 * Songs shipped with the app. They are copied into the user's library on first launch
 * (and when an update adds new ones). Keep IDs stable and below FIRST_CUSTOM_SONG_ID.
 * Only add timing (bars, beats, time signature, tempo) when it is actually known.
 * Public-domain songs only: no copyrighted songs in the app.
 */
export const bundledSongs: readonly Song[] = [
  {
    id: 1,
    name: 'House of the Rising Sun',
    artist: 'Traditional',
    sourceType: 'bundled',
    originalKey: { root: 'A', mode: 'minor' },
    timeSignature: { beats: 6, unit: 8 },
    sections: [
      {
        id: 'rising-sun-intro',
        label: [SongSections.Intro],
        chords: [
          { root: 'A', quality: 'min' }, { root: 'C' }, { root: 'D' }, { root: 'F' },
          { root: 'A', quality: 'min' }, { root: 'C' }, { root: 'E' }, { root: 'E' },
        ],
        measures: [1, 1, 1, 1, 1, 1, 1, 1],
      },
      {
        id: 'rising-sun-verse',
        label: [SongSections.Verse, SongSections.Instrumental],
        chords: [
          { root: 'A', quality: 'min' }, { root: 'C' }, { root: 'D' }, { root: 'F' },
          { root: 'A', quality: 'min' }, { root: 'C' }, { root: 'E' }, { root: 'E' },
          { root: 'A', quality: 'min' }, { root: 'C' }, { root: 'D' }, { root: 'F' },
          { root: 'A', quality: 'min' }, { root: 'E' }, { root: 'A', quality: 'min' }, { root: 'E' },
        ],
        measures: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      },
    ],
    arrangement: [
      { sectionId: 'rising-sun-intro' },
      { sectionId: 'rising-sun-verse', repeat: 5 },
    ],
  },
  {
    id: 2,
    name: 'Scarborough Fair',
    artist: 'Traditional',
    sourceType: 'bundled',
    originalKey: { root: 'A', mode: 'minor' },
    timeSignature: { beats: 3, unit: 4 },
    sections: [
      {
        id: 'scarborough-verse',
        label: [SongSections.Verse],
        chords: [
          { root: 'A', quality: 'min' }, { root: 'G' }, { root: 'A', quality: 'min' },
          { root: 'C' }, { root: 'A', quality: 'min' }, { root: 'D' }, { root: 'A', quality: 'min' },
          { root: 'A', quality: 'min' }, { root: 'C' }, { root: 'G' }, { root: 'F' },
          { root: 'A', quality: 'min' }, { root: 'G' }, { root: 'A', quality: 'min' },
        ],
      },
    ],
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
  {
    id: 5,
    name: 'When the Saints Go Marching In',
    artist: 'Traditional',
    sourceType: 'bundled',
    originalKey: { root: 'G', mode: 'major' },
    timeSignature: { beats: 4, unit: 4 },
    sections: [
      {
        id: 'saints-verse',
        label: [SongSections.Verse],
        chords: [
          { root: 'G' }, { root: 'G' }, { root: 'G' }, { root: 'G' },
          { root: 'G' }, { root: 'G' }, { root: 'D' }, { root: 'D' },
          { root: 'G' }, { root: 'G', extension: '7' }, { root: 'C' }, { root: 'C' },
          { root: 'G' }, { root: 'D' }, { root: 'G' }, { root: 'G' },
        ],
        measures: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      },
    ],
    arrangement: [{ sectionId: 'saints-verse', repeat: 3 }],
  },
];
