import {
  ArrangementEntry,
  Chord,
  ChordAccidental,
  ChordExtension,
  ChordQuality,
  ChordRoot,
  NoteName,
  SongKey,
  SongSection,
} from '../models/chords';
import { SongSections } from '../models/enums';

/**
 * Reads a chord sheet pasted from anywhere (a website, notes, a ChordPro file, text scanned with
 * the camera) into song sections. Lyrics are skipped: only chords, section headings and a few
 * details (title, artist, key) are kept. Nothing is guessed: bar lines are kept only when the
 * sheet draws them, and the key only when the sheet states it.
 */

export interface ImportedSong {
  name?: string;
  artist?: string;
  key?: SongKey;
  sections: SongSection[];
  /** Only when the sheet plays sections in an order other than once each, top to bottom. */
  arrangement?: ArrangementEntry[];
  /** How many chords were written in a form the app cannot show exactly, and were simplified. */
  simplified: number;
}

// ---------------------------------------------------------------------------------------------
// Chords

interface ChordReading {
  chord: Chord;
  simplified: boolean;
}

const ACCIDENTALS: Record<string, ChordAccidental> = { '#': '♯', '♯': '♯', b: '♭', '♭': '♭' };

type Suffix = { quality?: ChordQuality; extension?: ChordExtension; simplified?: boolean };

/** Every chord suffix the reader understands, as written on chord sheets. */
const SUFFIXES: Record<string, Suffix> = (() => {
  const table: Record<string, Suffix> = { '': {} };
  const add = (names: string[], suffix: Suffix) => names.forEach((name) => (table[name] = suffix));

  add(['m', 'min', 'mi', '-'], { quality: 'min' });
  add(['maj', 'M', 'ma'], { quality: 'maj' });
  add(['dim', '°', 'o'], { quality: 'dim' });
  add(['aug', '+'], { quality: 'aug' });
  add(['sus', 'sus4'], { quality: 'sus', extension: '4' });
  add(['sus2'], { quality: 'sus', extension: '2' });
  add(['5'], { simplified: true });

  for (const ext of ['2', '4', '6', '7', '9', '11', '13'] as ChordExtension[]) {
    add([ext], { extension: ext });
    add([`add${ext}`], { quality: 'add', extension: ext });
  }
  for (const ext of ['6', '7', '9', '11', '13'] as ChordExtension[]) {
    add([`m${ext}`, `min${ext}`, `mi${ext}`, `-${ext}`], { quality: 'min', extension: ext });
  }
  for (const ext of ['7', '9', '11', '13'] as ChordExtension[]) {
    add([`maj${ext}`, `M${ext}`, `ma${ext}`, `Δ${ext}`], { quality: 'maj', extension: ext });
  }
  add(['Δ'], { quality: 'maj', extension: '7' });
  add(['dim7', '°7', 'o7'], { quality: 'dim', extension: '7' });
  add(['aug7', '+7', '7#5', '7+5'], { quality: 'aug', extension: '7' });
  add(['b5', '♭5', '-5'], { extension: '♭5' });
  // Forms the app has no exact match for: keep the closest chord it can show.
  add(['m7b5', 'm7♭5', 'ø', 'ø7', 'min7b5'], { quality: 'min', extension: '7', simplified: true });
  add(['7sus4', '7sus', '9sus4', '9sus'], { quality: 'sus', extension: '4', simplified: true });
  add(['7b9', '7♭9', '7#9', '7♯9', '7b5', '7♭5'], { extension: '7', simplified: true });
  add(['6/9', '69'], { extension: '6', simplified: true });
  add(['madd9', 'm(add9)'], { quality: 'min', simplified: true });
  return table;
})();

const CHORD_PATTERN = /^([A-G])([#b♯♭]?)(.*?)(?:\/([A-G])([#b♯♭]?))?$/;

function readNote(root: string, accidental: string): NoteName {
  return { root: root as ChordRoot, ...(accidental ? { accidental: ACCIDENTALS[accidental] } : {}) };
}

/** Reads one chord such as "F#m7", "Bbmaj7/D" or "Csus2", or returns undefined if it is not one. */
export function readChord(token: string): ChordReading | undefined {
  const match = CHORD_PATTERN.exec(token.trim());
  if (!match) return undefined;
  const [, root, accidental, rawSuffix, bassRoot, bassAccidental] = match;
  const suffix = SUFFIXES[rawSuffix.replace(/[()]/g, '')];
  if (!suffix) return undefined;

  const chord: Chord = { ...readNote(root, accidental) };
  if (suffix.quality) chord.quality = suffix.quality;
  if (suffix.extension) chord.extension = suffix.extension;
  if (bassRoot) chord.bass = readNote(bassRoot, bassAccidental);
  return { chord, simplified: !!suffix.simplified };
}

// ---------------------------------------------------------------------------------------------
// Lines

const HEADINGS: [RegExp, SongSections][] = [
  // English, Spanish, and the names Japanese sheets use (Aメロ, Bメロ, サビ…).
  [/^intro(duction)?$|^イントロ$|^前奏$/, SongSections.Intro],
  [/^verse$|^v$|^estrofa$|^a ?melo$|^aメロ$/, SongSections.Verse],
  [/^pre[- ]?chorus$|^pre$|^build$|^lift$|^b ?melo$|^bメロ$/, SongSections.PreChorus],
  [/^chorus$|^refrain$|^hook$|^coro$|^estribillo$|^sabi$|^大?サビ$/, SongSections.Chorus],
  [/^bridge$|^middle ?8$|^puente$|^c ?melo$|^cメロ$/, SongSections.Bridge],
  [/^(guitar |piano |sax )?solo$|^ギターソロ$/, SongSections.Solo],
  [/^instrumental$|^inst\.?$/, SongSections.Instrumental],
  [/^interlude$|^break$|^interludio$|^間奏$/, SongSections.Interlude],
  [/^outro$|^ending$|^coda$|^tag$|^final$|^アウトロ$|^エンディング$|^後奏$/, SongSections.Outro],
];

interface Heading {
  /** The heading as written, without brackets, number or repeat mark. */
  name: string;
  type?: SongSections;
  repeat?: number;
}

const REPEAT_MARK = /\(?\s*(?:x\s*(\d+)|(\d+)\s*x)\s*\)?$/i;

/** Reads a repeat mark such as "x2", "(x3)" or "2x" at the end of `text`. */
function splitRepeat(text: string): { rest: string; repeat?: number } {
  const match = REPEAT_MARK.exec(text);
  if (!match) return { rest: text };
  const repeat = Number(match[1] ?? match[2]);
  return { rest: text.slice(0, match.index).trim(), repeat: repeat > 1 ? repeat : undefined };
}

function headingFrom(text: string, hasMarker: boolean): Heading | undefined {
  const { rest, repeat } = splitRepeat(text.replace(/:$/, '').trim());
  const name = rest.replace(/\s*\d+$/, '').replace(/:$/, '').trim();
  if (!name || name.length > 24) return undefined;
  // "[Am]" is a chord, not a heading.
  if (readChord(name)) return undefined;
  const type = HEADINGS.find(([pattern]) => pattern.test(name.toLowerCase()))?.[1];
  // A known section word is a heading on its own; anything else needs brackets or a colon.
  if (type === undefined && !hasMarker) return undefined;
  return { name, type, repeat };
}

/**
 * Reads a section heading: "Chorus", "[Verse 2]", "Bridge:", "{soc}", "Chorus x2". It may share
 * the line with the section's chords, as in "Verse 1: Am G C" or "[Intro] | Am | G |".
 */
function readHeading(line: string): { heading: Heading; rest?: string } | undefined {
  const text = line.trim();
  const chordPro = /^\{\s*(start_of_chorus|soc|start_of_verse|sov|start_of_bridge|sob|c|comment|ci)\s*:?\s*(.*?)\s*\}$/i.exec(text);
  if (chordPro) {
    const directive = chordPro[1].toLowerCase();
    const fallback = directive.endsWith('chorus') || directive === 'soc' ? 'Chorus'
      : directive.endsWith('verse') || directive === 'sov' ? 'Verse'
        : directive.endsWith('bridge') || directive === 'sob' ? 'Bridge' : '';
    const heading = headingFrom(chordPro[2] || fallback, true);
    return heading ? { heading } : undefined;
  }

  const bracketed = /^[[(]([^\])]+)[\])]\s*(.*)$/.exec(text);
  if (bracketed) {
    const heading = headingFrom(bracketed[1], true);
    if (!heading) return undefined;
    const tail = splitRepeat(bracketed[2]);
    if (tail.repeat && !heading.repeat) heading.repeat = tail.repeat;
    return { heading, rest: tail.rest || undefined };
  }

  const colon = /^([^:]+):\s*(.*)$/.exec(text);
  if (colon) {
    const heading = headingFrom(colon[1], true);
    return heading ? { heading, rest: colon[2] || undefined } : undefined;
  }

  const heading = headingFrom(text, false);
  return heading ? { heading } : undefined;
}

interface ChordLine {
  bars: Chord[][] | undefined;
  chords: Chord[];
  repeat?: number;
  simplified: number;
}

const SKIPPED_TOKENS = new Set(['-', '–', '/', '//', '.', '..', '...', 'N.C.', 'NC', 'N.C', 'n.c.', ':', '||:', ':||', '%']);

/**
 * Reads a line made only of chords (and bar lines, repeat marks and the like), or returns
 * undefined for a lyric line. Inline ChordPro chords such as "[Am]Hello [G]world" count too.
 */
function readChordLine(line: string): ChordLine | undefined {
  const inline = [...line.matchAll(/\[([^\]]+)\]/g)].map((match) => match[1]);
  if (inline.length > 0 && inline.every((token) => readChord(token))) {
    const readings = inline.map((token) => readChord(token)!);
    return {
      bars: undefined,
      chords: readings.map((reading) => reading.chord),
      simplified: readings.filter((reading) => reading.simplified).length,
    };
  }

  const { rest, repeat } = splitRepeat(line.trim());
  if (!rest) return undefined;
  const hasBars = rest.includes('|');
  const groups = rest.split('|').map((group) => group.trim());
  const bars: Chord[][] = [];
  let simplified = 0;

  for (const group of groups) {
    if (!group) continue;
    const bar: Chord[] = [];
    for (const token of group.split(/\s+/)) {
      if (SKIPPED_TOKENS.has(token) || /^:?\|*:?$/.test(token)) {
        if (token === '%' && bars.length > 0) bar.push(...bars[bars.length - 1].map((chord) => ({ ...chord })));
        continue;
      }
      const reading = readChord(token);
      if (!reading) return undefined;
      bar.push(reading.chord);
      if (reading.simplified) simplified += 1;
    }
    if (bar.length > 0) bars.push(bar);
  }

  const chords = bars.flat();
  if (chords.length === 0) return undefined;
  return { bars: hasBars ? bars : undefined, chords, repeat, simplified };
}

const KEY_PATTERN = /^([A-G])([#b♯♭]?)\s*(m(?!aj)|min(?:or)?|maj(?:or)?)?$/i;

function readKey(text: string): SongKey | undefined {
  const match = KEY_PATTERN.exec(text.trim());
  if (!match) return undefined;
  const [, root, accidental, mode] = match;
  const minor = !!mode && /^m(in(or)?)?$/i.test(mode) && mode !== 'M';
  return { ...readNote(root.toUpperCase(), accidental), mode: minor ? 'minor' : 'major' };
}

const META_PATTERN = /^\{?\s*(title|t|artist|a|subtitle|st|key|k|by)\s*[:=]\s*(.+?)\s*\}?$/i;
/** Sheet details the app has no place for. "Tuning: E A D G B E" must not become a section. */
const IGNORED_PATTERN = /^\{?\s*(capo|tuning|difficulty|author|strumming|tempo|bpm|time|chords used|transpose)\b/i;

// ---------------------------------------------------------------------------------------------
// Sheet

interface PendingSection {
  heading?: Heading;
  bars: Chord[][];
  measured: boolean;
  repeat?: number;
  /** Lyrics were written in this part, so it is sung rather than played only. */
  hasLyrics?: boolean;
}

/** Whether the sheet names its sections anywhere. If not, blank lines divide them. */
function hasHeadings(lines: string[]): boolean {
  return lines.some((line) => {
    if (!line || IGNORED_PATTERN.test(line) || readChordLine(line)) return false;
    const found = readHeading(line);
    return !!found && (!found.rest || !!readChordLine(found.rest));
  });
}

/**
 * The type of a part on a sheet without headings, from where it sits. Only parts with chords
 * and no lyrics get one: first is the intro, last the outro, any other an instrumental.
 * Sung parts are left without a type for the player to name.
 */
function typeByPosition(item: PendingSection, index: number, count: number): SongSections | undefined {
  if (item.hasLyrics || count < 2) return undefined;
  if (index === 0) return SongSections.Intro;
  if (index === count - 1) return SongSections.Outro;
  return SongSections.Instrumental;
}

/** Reads a pasted chord sheet. Returns no sections when it holds no chords. */
export function parseChordSheet(text: string, newId: () => string): ImportedSong {
  const result: ImportedSong = { sections: [], simplified: 0 };
  const pending: PendingSection[] = [];
  let current: PendingSection | undefined;
  let seenContent = false;

  const lines = text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.replace(/\t/g, ' ').trim());
  const byBlankLines = !hasHeadings(lines);
  let blockHasLyrics = false;

  for (const line of lines) {
    if (!line) {
      // Without headings, a blank line ends the part.
      if (byBlankLines && current && current.bars.length > 0) current = undefined;
      blockHasLyrics = false;
      continue;
    }
    if (IGNORED_PATTERN.test(line)) continue;

    const meta = META_PATTERN.exec(line);
    if (meta) {
      const field = meta[1].toLowerCase();
      const value = meta[2].trim();
      if (field === 'title' || field === 't') result.name = value;
      else if (field === 'artist' || field === 'a' || field === 'subtitle' || field === 'st' || field === 'by') result.artist = value;
      else result.key = readKey(value) ?? result.key;
      continue;
    }

    const addChords = (chordLine: ChordLine) => {
      if (!current) {
        current = { bars: [], measured: true, hasLyrics: blockHasLyrics };
        pending.push(current);
      }
      if (chordLine.bars) current.bars.push(...chordLine.bars);
      else {
        current.measured = false;
        current.bars.push(...chordLine.chords.map((chord) => [chord]));
      }
      if (chordLine.repeat && !current.repeat) current.repeat = chordLine.repeat;
      result.simplified += chordLine.simplified;
      seenContent = true;
    };

    // Chords first: "[Am]" and "A" are chords, not a heading or a title.
    const chordLine = readChordLine(line);
    if (chordLine) {
      addChords(chordLine);
      continue;
    }

    const found = readHeading(line);
    const headingChords = found?.rest ? readChordLine(found.rest) : undefined;
    if (found && (!found.rest || headingChords)) {
      current = { heading: found.heading, bars: [], measured: true, repeat: found.heading.repeat };
      pending.push(current);
      seenContent = true;
      if (headingChords) addChords(headingChords);
      continue;
    }

    // Any other line is lyrics, or the title when nothing has come before.
    if (seenContent) {
      blockHasLyrics = true;
      if (current) current.hasLyrics = true;
      continue;
    }
    // The first plain line before any chords is the title, perhaps with the artist.
    if (result.name === undefined) {
      const byMatch = /^(.+?)\s+(?:-|–|—|by)\s+(.+)$/i.exec(line);
      if (byMatch) {
        result.name = byMatch[1].trim();
        result.artist = result.artist ?? byMatch[2].trim();
      } else {
        result.name = line;
      }
    }
  }

  // Build the sections. A heading seen again with no chords of its own ("Chorus" written once
  // in full and then just named) plays the earlier section again, as do identical sections.
  const order: string[] = [];
  const repeats: number[] = [];
  const byName = new Map<string, SongSection>();

  const withChords = pending.filter((item) => item.bars.length > 0);
  const sung = new Map<string, boolean>();
  for (const item of pending) {
    const key = item.heading?.name.toLowerCase();
    const chords = item.bars.flat();
    let section: SongSection | undefined;

    if (chords.length === 0) {
      section = key ? byName.get(key) : undefined;
      if (!section) continue;
    } else {
      const measures = item.measured ? item.bars.map((bar) => bar.length) : undefined;
      const type = item.heading
        ? item.heading.type
        : byBlankLines
          ? typeByPosition(item, withChords.indexOf(item), withChords.length)
          : undefined;
      const label = type !== undefined ? [type] : [];
      const sameMusic = (existing: SongSection) =>
        JSON.stringify(existing.chords) === JSON.stringify(chords) &&
        JSON.stringify(existing.measures) === JSON.stringify(measures);
      section = byBlankLines
        ? // Without headings, the same chords sung (or not) again are the same part.
        result.sections.find((existing) => sameMusic(existing) && sung.get(existing.id) === !!item.hasLyrics)
        : result.sections.find((existing) => JSON.stringify(existing.label) === JSON.stringify(label) && sameMusic(existing));
      if (!section) {
        section = {
          id: newId(),
          label,
          chords,
          ...(measures ? { measures } : {}),
          // A heading the app has no type for is kept as a note, so nothing written is lost.
          ...(item.heading && item.heading.type === undefined ? { notes: item.heading.name } : {}),
        };
        result.sections.push(section);
        sung.set(section.id, !!item.hasLyrics);
      }
    }

    if (key && !byName.has(key)) byName.set(key, section);
    const times = item.repeat ?? 1;
    if (order[order.length - 1] === section.id) {
      repeats[repeats.length - 1] += times;
    } else {
      order.push(section.id);
      repeats.push(times);
    }
  }

  const arrangement = order.map((sectionId, index) => ({
    sectionId,
    ...(repeats[index] > 1 ? { repeat: repeats[index] } : {}),
  }));
  const plainOrder =
    arrangement.length === result.sections.length &&
    arrangement.every((entry, index) => entry.sectionId === result.sections[index].id && !entry.repeat);
  if (!plainOrder && arrangement.length > 0) result.arrangement = arrangement;

  return result;
}
