import {
  ArrangementEntry,
  Chord,
  ChordAccidental,
  ChordRoot,
  formatChord,
  KeyMode,
  Song,
  SongSection,
  TimeSignature,
} from '../../models/chords';
import { SongSections } from '../../models/enums';
import { SongInput } from '../../services/songService';

/**
 * The editor's working copy of a song. Bars are kept as one flag per chord ("a bar ends after
 * this chord"), so splitting and joining bars are simple flag changes. They are written back to
 * the same `measures` array the app has always stored.
 */
export interface SectionDraft {
  key: number;
  id: string;
  label: SongSections[];
  customName?: string;
  chords: Chord[];
  notes: string;
  /** null when the bar lines are off; otherwise one flag per chord, true when a bar ends after it. */
  barEnds: boolean[] | null;
  repeat: number;
}

export interface SongDraft {
  name: string;
  artist: string;
  notes: string;
  keyRoot: ChordRoot | null;
  keyAccidental?: ChordAccidental;
  keyMode: KeyMode;
  /** "4/4", or null when not set. */
  timeSignature: string | null;
  tempo: string;
  arrangement: ArrangementEntry[];
  sections: SectionDraft[];
}

export const TIME_SIGNATURES: TimeSignature[] = [
  { beats: 2, unit: 4 },
  { beats: 3, unit: 4 },
  { beats: 4, unit: 4 },
  { beats: 5, unit: 4 },
  { beats: 6, unit: 8 },
  { beats: 7, unit: 8 },
  { beats: 12, unit: 8 },
];

export const MAX_PLAY_COUNT = 16;

export function formatTimeSignature(timeSignature: TimeSignature) {
  return `${timeSignature.beats}/${timeSignature.unit}`;
}

let sectionIdCounter = 0;
export function newSectionId() {
  sectionIdCounter += 1;
  return `s-${Date.now().toString(36)}-${sectionIdCounter}`;
}

export function emptySection(key: number): SectionDraft {
  return { key, id: newSectionId(), label: [SongSections.Verse], chords: [], notes: '', barEnds: null, repeat: 1 };
}

export function barEndsFromMeasures(chordCount: number, measures?: number[]): boolean[] | null {
  if (!measures || measures.reduce((sum, count) => sum + count, 0) !== chordCount) {
    return null;
  }
  const barEnds = new Array<boolean>(chordCount).fill(false);
  let position = 0;
  for (const count of measures) {
    position += count;
    barEnds[position - 1] = true;
  }
  return barEnds;
}

export function measuresFromBarEnds(barEnds: boolean[]): number[] {
  const measures: number[] = [];
  let count = 0;
  barEnds.forEach((endsBar, index) => {
    count += 1;
    if (endsBar || index === barEnds.length - 1) {
      measures.push(count);
      count = 0;
    }
  });
  return measures;
}

export function sectionToDraft(section: SongSection, key: number): SectionDraft {
  return {
    key,
    id: section.id,
    label: [...section.label],
    customName: section.customName,
    chords: section.chords.map((chord) => ({ ...chord })),
    notes: section.notes ?? '',
    barEnds: barEndsFromMeasures(section.chords.length, section.measures),
    repeat: section.repeat ?? 1,
  };
}

export function songToDraft(song: Song | undefined): SongDraft {
  return {
    name: song?.name ?? '',
    artist: song?.artist ?? '',
    notes: song?.notes ?? '',
    keyRoot: song?.originalKey?.root ?? null,
    keyAccidental: song?.originalKey?.accidental,
    keyMode: song?.originalKey?.mode ?? 'major',
    timeSignature: song?.timeSignature ? formatTimeSignature(song.timeSignature) : null,
    tempo: song?.tempo ? String(song.tempo) : '',
    arrangement: song?.arrangement ? song.arrangement.map((entry) => ({ ...entry })) : [],
    sections: song ? song.sections.map((section, index) => sectionToDraft(section, index + 1)) : [emptySection(1)],
  };
}

export function draftToInput(draft: SongDraft): SongInput {
  const tempoValue = Number.parseInt(draft.tempo, 10);
  const sectionIds = new Set(draft.sections.map((section) => section.id));
  return {
    name: draft.name.trim(),
    artist: draft.artist.trim(),
    notes: draft.notes.trim() || undefined,
    originalKey: draft.keyRoot ? { root: draft.keyRoot, accidental: draft.keyAccidental, mode: draft.keyMode } : undefined,
    timeSignature: TIME_SIGNATURES.find((item) => formatTimeSignature(item) === draft.timeSignature),
    tempo: Number.isFinite(tempoValue) && tempoValue > 0 ? tempoValue : undefined,
    arrangement: draft.arrangement.filter((entry) => sectionIds.has(entry.sectionId)),
    sections: draft.sections.map((section) => ({
      id: section.id,
      label: [...section.label],
      customName: section.customName,
      chords: [...section.chords],
      notes: section.notes.trim() || undefined,
      measures: section.barEnds ? measuresFromBarEnds(section.barEnds) : undefined,
      repeat: section.repeat > 1 ? section.repeat : undefined,
    })),
  };
}

/** A comparable snapshot of what would be saved, to tell whether there are unsaved changes. */
export function draftSignature(draft: SongDraft): string {
  return JSON.stringify(draftToInput(draft));
}

export type EditTab = 'details' | 'sections' | 'arrangement';

export interface DraftProblem {
  tab: EditTab;
  /** Translation key of the message. */
  message: string;
  /** The section with the problem, for the Sections tab. */
  sectionKey?: number;
}

/** The first reason the draft cannot be saved, or null. Same rules as before the redesign. */
export function validateDraft(draft: SongDraft): DraftProblem | null {
  if (!draft.name.trim()) return { tab: 'details', message: 'error-title-required' };
  if (!draft.artist.trim()) return { tab: 'details', message: 'error-artist-required' };
  if (draft.sections.length === 0) return { tab: 'sections', message: 'error-section-required' };
  for (const section of draft.sections) {
    if (section.chords.length === 0) {
      return { tab: 'sections', message: 'chords-required', sectionKey: section.key };
    }
  }
  return null;
}

/** Chord indexes grouped by tile: one group per bar, or one per chord when the bar lines are off. */
export function draftTiles(section: Pick<SectionDraft, 'chords' | 'barEnds'>): number[][] {
  if (!section.barEnds) {
    return section.chords.map((_, index) => [index]);
  }
  const tiles: number[][] = [];
  let current: number[] = [];
  section.chords.forEach((_, index) => {
    current.push(index);
    if (section.barEnds![index] || index === section.chords.length - 1) {
      tiles.push(current);
      current = [];
    }
  });
  return tiles;
}

/**
 * Add a chord. `same` puts it at the end of the given bar (the last bar when none is given);
 * `new` starts a new bar at the end of the section.
 */
export function addChord(section: SectionDraft, chord: Chord, placement: 'new' | 'same', tileIndex?: number): SectionDraft {
  const tiles = draftTiles(section);
  if (placement === 'same' && section.barEnds && tiles.length > 0) {
    const tile = tiles[tileIndex !== undefined && tileIndex < tiles.length ? tileIndex : tiles.length - 1];
    const insertAt = tile[tile.length - 1] + 1;
    const chords = [...section.chords];
    chords.splice(insertAt, 0, chord);
    const barEnds = [...section.barEnds];
    // The previous last chord of the bar no longer ends it; the new one does.
    barEnds[insertAt - 1] = false;
    barEnds.splice(insertAt, 0, true);
    return { ...section, chords, barEnds };
  }
  return {
    ...section,
    chords: [...section.chords, chord],
    barEnds: section.barEnds ? [...section.barEnds, true] : null,
  };
}

export function replaceChord(section: SectionDraft, chordIndex: number, chord: Chord): SectionDraft {
  return { ...section, chords: section.chords.map((item, index) => (index === chordIndex ? chord : item)) };
}

export function deleteChord(section: SectionDraft, chordIndex: number): SectionDraft {
  let barEnds = section.barEnds ? [...section.barEnds] : null;
  if (barEnds) {
    // Removing the chord that closes a bar hands the bar end to the chord before it, within the same bar.
    if (barEnds[chordIndex] && chordIndex > 0 && !barEnds[chordIndex - 1]) {
      barEnds[chordIndex - 1] = true;
    }
    barEnds = barEnds.filter((_, index) => index !== chordIndex);
    if (barEnds.length > 0) {
      barEnds[barEnds.length - 1] = true;
    }
  }
  return { ...section, chords: section.chords.filter((_, index) => index !== chordIndex), barEnds };
}

/** Move the last chord of a shared bar into its own bar. Does nothing for a bar with one chord. */
export function splitBar(section: SectionDraft, tileIndex: number): SectionDraft {
  const tile = draftTiles(section)[tileIndex];
  if (!section.barEnds || !tile || tile.length < 2) {
    return section;
  }
  const barEnds = [...section.barEnds];
  barEnds[tile[tile.length - 2]] = true;
  return { ...section, barEnds };
}

export function toggleBarLines(section: SectionDraft): SectionDraft {
  // Turning bar lines on starts with one chord per bar.
  return { ...section, barEnds: section.barEnds ? null : section.chords.map(() => true) };
}

/** Each chord once, in the order it first appears in the song. */
export function chordsInSong(sections: Pick<SectionDraft, 'chords'>[]): Chord[] {
  const seen = new Set<string>();
  const result: Chord[] = [];
  for (const section of sections) {
    for (const chord of section.chords) {
      const { beats, ...shape } = chord;
      void beats;
      const name = formatChord(shape);
      if (!seen.has(name)) {
        seen.add(name);
        result.push(shape);
      }
    }
  }
  return result;
}

export const TAP_TEMPO_RESET_MS = 2000;

/**
 * Record a tap at `now`. A pause longer than two seconds starts again.
 * Returns the new tap list and the tempo from the average time between taps, once there are two.
 */
export function tapTempo(taps: number[], now: number): { taps: number[]; bpm?: number } {
  const last = taps[taps.length - 1];
  const next = last !== undefined && now - last <= TAP_TEMPO_RESET_MS ? [...taps, now] : [now];
  if (next.length < 2) {
    return { taps: next };
  }
  const average = (next[next.length - 1] - next[0]) / (next.length - 1);
  const bpm = Math.round(60000 / average);
  return { taps: next, bpm: Math.max(1, Math.min(999, bpm)) };
}

/**
 * Move a run of tiles (bars, or chords when the bar lines are off) out of a section into a new
 * section of its own, with no type yet. Chords after the run go into a third section of the
 * original type, so the song still plays in the same order. Where the arrangement plays the
 * original section, it now plays the parts in turn (all of them again for each repeat). The play
 * count stays with the first part. Returns null when the run is the whole section.
 */
export function moveTilesToNewSection(
  draft: SongDraft,
  sectionKey: number,
  fromTile: number,
  toTile: number,
  nextKey: () => number,
): { draft: SongDraft; movedKey: number } | null {
  const section = draft.sections.find((item) => item.key === sectionKey);
  if (!section) return null;
  const tiles = draftTiles(section);
  const from = Math.max(0, Math.min(fromTile, toTile));
  const to = Math.min(tiles.length - 1, Math.max(fromTile, toTile));
  if (from === 0 && to === tiles.length - 1) return null;

  const piece = (tileGroup: number[][]) => {
    const indexes = tileGroup.flat();
    return {
      chords: indexes.map((index) => ({ ...section.chords[index] })),
      barEnds: section.barEnds ? indexes.map((index) => section.barEnds![index]) : null,
    };
  };
  const before = piece(tiles.slice(0, from));
  const moved = piece(tiles.slice(from, to + 1));
  const after = piece(tiles.slice(to + 1));
  // The last chord of a piece always ends its bar.
  for (const part of [before, moved, after]) {
    if (part.barEnds && part.barEnds.length > 0) part.barEnds[part.barEnds.length - 1] = true;
  }

  const movedSection: SectionDraft = {
    key: nextKey(),
    id: newSectionId(),
    label: [],
    chords: moved.chords,
    notes: '',
    barEnds: moved.barEnds,
    repeat: 1,
  };
  const parts: SectionDraft[] = [];
  if (before.chords.length > 0) {
    parts.push({ ...section, chords: before.chords, barEnds: before.barEnds });
  }
  parts.push(parts.length === 0 ? { ...movedSection, id: section.id, repeat: section.repeat } : movedSection);
  if (after.chords.length > 0) {
    parts.push({
      ...section,
      key: nextKey(),
      id: newSectionId(),
      chords: after.chords,
      barEnds: after.barEnds,
      notes: '',
      repeat: 1,
    });
  }

  const index = draft.sections.indexOf(section);
  const ids = parts.map((part) => part.id);
  const arrangement = draft.arrangement.flatMap((entry) =>
    entry.sectionId === section.id
      ? Array.from({ length: entry.repeat ?? 1 }, () => ids.map((sectionId) => ({ sectionId }))).flat()
      : [entry],
  );
  return {
    draft: {
      ...draft,
      sections: [...draft.sections.slice(0, index), ...parts, ...draft.sections.slice(index + 1)],
      arrangement,
    },
    movedKey: parts.find((part) => part.chords === moved.chords)!.key,
  };
}

/**
 * Join a section with the one after it: its chords follow on, and the next section goes away.
 * The joined section keeps the first section's type (the second's when the first has none) and
 * both sets of notes. When the two play a different number of times, the chords are written out
 * that many times and the play count becomes 1, so the song sounds the same. Where the
 * arrangement plays the first section straight before the second, it now plays the joined one.
 * Returns null when there is no next section, or when the arrangement plays either section
 * without the other, since joining them would change the song.
 */
export function joinWithNextSection(draft: SongDraft, sectionKey: number): SongDraft | null {
  const index = draft.sections.findIndex((item) => item.key === sectionKey);
  const first = draft.sections[index];
  const second = draft.sections[index + 1];
  if (!first || !second) return null;

  let arrangement = draft.arrangement;
  if (arrangement.length > 0) {
    // One entry per play, so a repeated entry can pair with its neighbour.
    const plays = arrangement.flatMap((entry) =>
      Array.from({ length: Math.max(1, entry.repeat ?? 1) }, () => entry.sectionId),
    );
    const joined: string[] = [];
    for (let at = 0; at < plays.length; at += 1) {
      if (plays[at] === first.id && plays[at + 1] === second.id) {
        joined.push(first.id);
        at += 1;
      } else if (plays[at] === first.id || plays[at] === second.id) {
        return null;
      } else {
        joined.push(plays[at]);
      }
    }
    arrangement = [];
    for (const sectionId of joined) {
      const last = arrangement[arrangement.length - 1];
      if (last && last.sectionId === sectionId) {
        last.repeat = (last.repeat ?? 1) + 1;
      } else {
        arrangement.push({ sectionId });
      }
    }
  }

  // Bar lines stay on if either section has them; a section without them has one chord per bar.
  const withBars = first.barEnds !== null || second.barEnds !== null;
  const ends = (section: SectionDraft) => {
    const flags = section.barEnds ? [...section.barEnds] : section.chords.map(() => true);
    if (flags.length > 0) flags[flags.length - 1] = true;
    return flags;
  };
  const sameCount = first.repeat === second.repeat;
  const times = (section: SectionDraft) => (sameCount ? 1 : Math.max(1, section.repeat));
  const chords: Chord[] = [];
  const barEnds: boolean[] = [];
  for (const section of [first, second]) {
    for (let time = 0; time < times(section); time += 1) {
      chords.push(...section.chords.map((chord) => ({ ...chord })));
      barEnds.push(...ends(section));
    }
  }

  const typed = first.label.length > 0 || !!first.customName;
  const result: SectionDraft = {
    ...first,
    label: typed ? first.label : [...second.label],
    customName: typed ? first.customName : second.customName,
    chords,
    barEnds: withBars ? barEnds : null,
    notes: [first.notes, second.notes].filter((note) => note.trim()).join('\n'),
    repeat: sameCount ? first.repeat : 1,
  };
  return {
    ...draft,
    sections: [...draft.sections.slice(0, index), result, ...draft.sections.slice(index + 2)],
    arrangement,
  };
}
