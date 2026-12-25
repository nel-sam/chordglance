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
  joinWithNextSection,
  moveTilesToNewSection,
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

describe('moveTilesToNewSection', () => {
  const D: Chord = { root: 'D' };
  function draftWith(barEnds: boolean[] | null, arrangement = [{ sectionId: 's', repeat: 2 }, { sectionId: 'other' }]) {
    const draft = songToDraft(undefined);
    draft.sections = [
      { ...section([C, G, Am, F, D], barEnds), notes: 'loud', repeat: 3 },
      { key: 2, id: 'other', label: [SongSections.Chorus], chords: [G], notes: '', barEnds: null, repeat: 1 },
    ];
    draft.arrangement = arrangement;
    return draft;
  }
  let key = 10;
  const nextKey = () => key++;

  it('moves a run from the middle into its own section, keeping what follows in order', () => {
    const result = moveTilesToNewSection(draftWith(null), 1, 1, 2, nextKey)!;
    const [first, moved, rest, other] = result.draft.sections;
    expect(first).toMatchObject({ id: 's', label: [SongSections.Verse], chords: [C], notes: 'loud', repeat: 3 });
    expect(moved).toMatchObject({ label: [], chords: [G, Am], notes: '', repeat: 1 });
    expect(rest).toMatchObject({ label: [SongSections.Verse], chords: [F, D], notes: '', repeat: 1 });
    expect(other.id).toBe('other');
    expect(result.movedKey).toBe(moved.key);
    // Each play of the old section now plays the three parts in turn.
    expect(result.draft.arrangement.map((entry) => entry.sectionId)).toEqual([
      's', moved.id, rest.id, 's', moved.id, rest.id, 'other',
    ]);
  });

  it('works by bar when the bar lines are on, accepting the ends in either order', () => {
    // | C G | Am | F D |
    const result = moveTilesToNewSection(draftWith([false, true, true, false, true]), 1, 2, 1, nextKey)!;
    const [first, moved, rest] = result.draft.sections;
    expect(first).toMatchObject({ chords: [C, G], barEnds: [false, true] });
    expect(moved).toMatchObject({ chords: [Am, F, D], barEnds: [true, false, true] });
    expect(rest).toMatchObject({ label: [SongSections.Chorus] });
  });

  it('moves the start of a section, the moved part taking its place in the arrangement', () => {
    const result = moveTilesToNewSection(draftWith(null, []), 1, 0, 1, nextKey)!;
    const [moved, rest] = result.draft.sections;
    expect(moved).toMatchObject({ id: 's', label: [], chords: [C, G], repeat: 3 });
    expect(rest).toMatchObject({ label: [SongSections.Verse], chords: [Am, F, D] });
    expect(result.draft.arrangement).toEqual([]);
  });

  it('moves the end of a section without leaving an empty part', () => {
    const result = moveTilesToNewSection(draftWith(null), 1, 3, 4, nextKey)!;
    expect(result.draft.sections.map((item) => item.chords.length)).toEqual([3, 2, 1]);
  });

  it('does nothing for the whole section', () => {
    expect(moveTilesToNewSection(draftWith(null), 1, 0, 4, nextKey)).toBeNull();
  });
});

describe('joinWithNextSection', () => {
  const D: Chord = { root: 'D' };
  function draftWith(arrangement: { sectionId: string; repeat?: number }[] = []) {
    const draft = songToDraft(undefined);
    draft.sections = [
      { key: 1, id: 'a', label: [SongSections.Verse], chords: [C, G], notes: 'soft', barEnds: null, repeat: 1 },
      { key: 2, id: 'b', label: [SongSections.Chorus], chords: [Am, F], notes: 'loud', barEnds: null, repeat: 1 },
      { key: 3, id: 'c', label: [SongSections.Outro], chords: [D], notes: '', barEnds: null, repeat: 1 },
    ];
    draft.arrangement = arrangement;
    return draft;
  }

  it('puts the next section\'s chords after this one and removes it', () => {
    const result = joinWithNextSection(draftWith(), 1)!;
    expect(result.sections).toHaveLength(2);
    expect(result.sections[0]).toMatchObject({
      key: 1, id: 'a', label: [SongSections.Verse], chords: [C, G, Am, F], notes: 'soft\nloud', barEnds: null, repeat: 1,
    });
    expect(result.sections[1].id).toBe('c');
  });

  it('returns null for the last section', () => {
    expect(joinWithNextSection(draftWith(), 3)).toBeNull();
  });

  it('takes the next section\'s type when this one has none', () => {
    const draft = draftWith();
    draft.sections[0].label = [];
    expect(joinWithNextSection(draft, 1)!.sections[0].label).toEqual([SongSections.Chorus]);
  });

  it('keeps bar lines when either section has them', () => {
    const draft = draftWith();
    // | C G | and Am F with no bar lines (one chord per bar).
    draft.sections[0].barEnds = [false, true];
    expect(joinWithNextSection(draft, 1)!.sections[0].barEnds).toEqual([false, true, true, true]);
  });

  it('writes the chords out when the play counts differ, and keeps a shared count', () => {
    const draft = draftWith();
    draft.sections[0].repeat = 2;
    expect(joinWithNextSection(draft, 1)!.sections[0]).toMatchObject({ chords: [C, G, C, G, Am, F], repeat: 1 });
    draft.sections[1].repeat = 2;
    expect(joinWithNextSection(draft, 1)!.sections[0]).toMatchObject({ chords: [C, G, Am, F], repeat: 2 });
  });

  it('plays the joined section wherever the arrangement played the pair', () => {
    const result = joinWithNextSection(
      draftWith([{ sectionId: 'a' }, { sectionId: 'b' }, { sectionId: 'a' }, { sectionId: 'b' }, { sectionId: 'c' }]),
      1,
    )!;
    expect(result.arrangement).toEqual([{ sectionId: 'a', repeat: 2 }, { sectionId: 'c' }]);
  });

  it('refuses when the arrangement plays one section without the other', () => {
    expect(joinWithNextSection(draftWith([{ sectionId: 'a', repeat: 2 }, { sectionId: 'b' }]), 1)).toBeNull();
    expect(joinWithNextSection(draftWith([{ sectionId: 'b' }, { sectionId: 'c' }]), 1)).toBeNull();
  });
});
