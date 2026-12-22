import { describe, expect, it } from '@jest/globals';

import { Chord } from '../../../models/chords';
import { SongSections } from '../../../models/enums';
import { bundledSongs } from '../../../state/data';
import {
  addChord,
  chordsInSong,
  deleteChord,
  draftTiles,
  draftToInput,
  replaceChord,
  SectionDraft,
  songToDraft,
  splitBar,
  tapTempo,
  validateDraft,
} from '../editModel';

const C: Chord = { root: 'C' };
const F: Chord = { root: 'F' };
const G: Chord = { root: 'G' };
const Am: Chord = { root: 'A', quality: 'min' };

function section(chords: Chord[], barEnds: boolean[] | null): SectionDraft {
  return { key: 1, id: 's', label: [SongSections.Verse], chords, notes: '', barEnds, repeat: 1 };
}

describe('songToDraft and draftToInput', () => {
  it('round-trips every bundled song without changing it', () => {
    for (const song of bundledSongs) {
      const input = draftToInput(songToDraft(song));
      expect(input.sections.map((item) => item.measures)).toEqual(song.sections.map((item) => item.measures));
      expect(input.sections.map((item) => item.chords)).toEqual(song.sections.map((item) => item.chords));
      expect(input.arrangement).toEqual(song.arrangement ?? []);
      expect(input.originalKey).toEqual(song.originalKey ? { accidental: undefined, ...song.originalKey } : undefined);
    }
  });
});

describe('draftTiles', () => {
  it('groups chords by bar', () => {
    expect(draftTiles(section([C, Am, F], [true, false, true]))).toEqual([[0], [1, 2]]);
  });

  it('gives every chord its own tile when bar lines are off', () => {
    expect(draftTiles(section([C, Am, F], null))).toEqual([[0], [1], [2]]);
  });
});

describe('addChord', () => {
  it('adds a new bar at the end', () => {
    const result = addChord(section([C, Am], [true, true]), F, 'new');
    expect(result.chords).toEqual([C, Am, F]);
    expect(result.barEnds).toEqual([true, true, true]);
  });

  it('puts the chord in the selected bar', () => {
    const result = addChord(section([C, Am], [true, true]), F, 'same', 0);
    expect(result.chords).toEqual([C, F, Am]);
    expect(draftTiles(result)).toEqual([[0, 1], [2]]);
  });

  it('uses the last bar when no tile is selected', () => {
    const result = addChord(section([C, Am], [true, true]), F, 'same');
    expect(draftTiles(result)).toEqual([[0], [1, 2]]);
  });

  it('adds its own tile when bar lines are off', () => {
    const result = addChord(section([C], null), F, 'same');
    expect(result.chords).toEqual([C, F]);
    expect(result.barEnds).toBeNull();
  });
});

describe('splitBar', () => {
  it('moves the last chord of a shared bar into its own bar', () => {
    const result = splitBar(section([C, Am, F, G], [true, false, false, true]), 1);
    expect(draftTiles(result)).toEqual([[0], [1, 2], [3]]);
  });

  it('does nothing for a bar with one chord', () => {
    const start = section([C, Am], [true, true]);
    expect(splitBar(start, 0)).toBe(start);
  });
});

describe('deleteChord', () => {
  it('keeps the other bars intact when deleting the end of a shared bar', () => {
    const result = deleteChord(section([C, Am, F, G], [true, false, true, true]), 2);
    expect(result.chords).toEqual([C, Am, G]);
    expect(draftTiles(result)).toEqual([[0], [1], [2]]);
  });

  it('removes a one-chord bar', () => {
    const result = deleteChord(section([C, Am, F], [true, false, true]), 0);
    expect(draftTiles(result)).toEqual([[0, 1]]);
  });

  it('works without bar lines', () => {
    expect(deleteChord(section([C, Am], null), 0).chords).toEqual([Am]);
  });
});

describe('replaceChord', () => {
  it('changes one chord and keeps the bars', () => {
    const result = replaceChord(section([C, Am], [false, true]), 1, F);
    expect(result.chords).toEqual([C, F]);
    expect(result.barEnds).toEqual([false, true]);
  });
});

describe('chordsInSong', () => {
  it('lists each chord once, in order, ignoring beats', () => {
    expect(chordsInSong([{ chords: [C, Am, { ...C, beats: 2 }] }, { chords: [F, Am] }])).toEqual([C, Am, F]);
  });
});

describe('validateDraft', () => {
  it('points at the Details tab for a missing title', () => {
    const draft = songToDraft(undefined);
    expect(validateDraft(draft)).toMatchObject({ tab: 'details', message: 'error-title-required' });
  });

  it('points at the section without chords', () => {
    const draft = { ...songToDraft(undefined), name: 'A', artist: 'B' };
    expect(validateDraft(draft)).toMatchObject({ tab: 'sections', sectionKey: 1 });
  });

  it('accepts a section with no type', () => {
    const draft = songToDraft(bundledSongs[2]);
    draft.sections[0].label = [];
    expect(validateDraft(draft)).toBeNull();
  });

  it('accepts a complete song', () => {
    expect(validateDraft(songToDraft(bundledSongs[0]))).toBeNull();
  });
});

describe('tapTempo', () => {
  it('averages the time between taps', () => {
    let state = tapTempo([], 0);
    expect(state.bpm).toBeUndefined();
    state = tapTempo(state.taps, 500);
    expect(state.bpm).toBe(120);
    state = tapTempo(state.taps, 1000);
    state = tapTempo(state.taps, 1650);
    // (1650 - 0) / 3 = 550 ms → 109 BPM
    expect(state.bpm).toBe(109);
  });

  it('starts again after a two-second pause', () => {
    const state = tapTempo([0, 500], 3000);
    expect(state).toEqual({ taps: [3000] });
  });
});
