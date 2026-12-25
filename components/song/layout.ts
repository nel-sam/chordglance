import { Chord, getArrangement, getMeasures, Song, SongSection } from '../../models/chords';

/**
 * Tiles for a section: one per bar when the bar lines are known,
 * otherwise one per chord.
 */
export function sectionTiles(section: Pick<SongSection, 'chords' | 'measures'>): Chord[][] {
  return getMeasures(section) ?? section.chords.map((chord) => [chord]);
}

/** Bars in one pass through a section, counting chords when the bar lines are off. */
export function sectionLength(section: Pick<SongSection, 'chords' | 'measures'>): number {
  return sectionTiles(section).length;
}

export interface StructureSegment {
  key: string;
  section: SongSection;
  /** Bars times the section's own play count. */
  weight: number;
}

/**
 * The song in playing order: the arrangement if there is one, otherwise the sections as added.
 * An arrangement entry played ×3 becomes three segments.
 */
export function structureSegments(song: Pick<Song, 'sections' | 'arrangement'>): StructureSegment[] {
  const sectionsById = new Map(song.sections.map((section) => [section.id, section]));
  const segments: StructureSegment[] = [];
  getArrangement(song).forEach((entry, entryIndex) => {
    const section = sectionsById.get(entry.sectionId);
    if (!section) return;
    const weight = Math.max(1, sectionLength(section)) * Math.max(1, section.repeat ?? 1);
    const times = Math.max(1, entry.repeat ?? 1);
    for (let time = 0; time < times; time += 1) {
      segments.push({ key: `${entryIndex}-${time}`, section, weight });
    }
  });
  return segments;
}

/**
 * Widths for segments in proportion to their weights, each at least `minWidth`.
 * The gap shrinks to 1 when the strip would not fit otherwise.
 */
export function segmentWidths(
  weights: number[],
  totalWidth: number,
  { minWidth = 6, gap = 3 }: { minWidth?: number; gap?: number } = {},
): { widths: number[]; gap: number } {
  const count = weights.length;
  if (count === 0 || totalWidth <= 0) {
    return { widths: weights.map(() => 0), gap };
  }
  let usedGap = gap;
  if (count * minWidth + (count - 1) * usedGap > totalWidth) {
    usedGap = 1;
  }
  const available = totalWidth - (count - 1) * usedGap;
  // Very long songs on narrow screens: share the space evenly rather than overflow.
  const floor = Math.min(minWidth, available / count);

  // Segments below the minimum are pinned to it; the rest share what is left by weight.
  const pinned = new Array<boolean>(count).fill(false);
  let widths: number[] = [];
  for (let pass = 0; pass < count; pass += 1) {
    const free = available - pinned.filter(Boolean).length * floor;
    const freeWeight = weights.reduce((sum, weight, index) => sum + (pinned[index] ? 0 : weight), 0);
    widths = weights.map((weight, index) => (pinned[index] ? floor : freeWeight > 0 ? (weight / freeWeight) * free : 0));
    let changed = false;
    widths.forEach((width, index) => {
      if (!pinned[index] && width < floor) {
        pinned[index] = true;
        changed = true;
      }
    });
    if (!changed) break;
  }
  return { widths, gap: usedGap };
}

export const COMPACT = {
  nameHeight: 22,
  nameGap: 6,
  sectionGap: 12,
  rowGap: 4,
  noteLineHeight: 20,
  minTile: 44,
  maxTile: 80,
  minFont: 22,
  maxFont: 38,
} as const;

export interface CompactSectionInput {
  tiles: number;
  hasNotes?: boolean;
}

export interface CompactLayout {
  tileHeight: number;
  fontSize: number;
  /** Tiles per row for each section, in order. */
  columns: number[];
  /** True when the song still does not fit and the view must scroll. */
  scrolls: boolean;
}

/**
 * Size the Compact view's tiles so the whole song fits in `availableHeight`:
 * divide the space left after section names and gaps by the number of tile rows,
 * between 44 and 80. If it is still too tall at 44, long sections use eight tiles a row.
 */
export function compactLayout(sections: CompactSectionInput[], availableHeight: number, fontScale = 1): CompactLayout {
  const fixed =
    sections.reduce(
      (sum, section) =>
        sum + COMPACT.nameHeight * fontScale + COMPACT.nameGap + (section.hasNotes ? COMPACT.noteLineHeight * fontScale : 0),
      0,
    ) +
    Math.max(0, sections.length - 1) * COMPACT.sectionGap;

  function attempt(columns: number[]) {
    const rows = sections.map((section, index) => Math.max(1, Math.ceil(section.tiles / columns[index])));
    const totalRows = rows.reduce((sum, count) => sum + count, 0);
    const rowGaps = rows.reduce((sum, count) => sum + (count - 1) * COMPACT.rowGap, 0);
    return totalRows > 0 ? (availableHeight - fixed - rowGaps) / totalRows : COMPACT.maxTile;
  }

  let columns = sections.map(() => 4);
  let raw = attempt(columns);
  if (raw < COMPACT.minTile && sections.some((section) => section.tiles > 8)) {
    const wide = sections.map((section) => (section.tiles > 8 ? 8 : 4));
    const wideRaw = attempt(wide);
    if (wideRaw > raw) {
      columns = wide;
      raw = wideRaw;
    }
  }

  const tileHeight = Math.round(Math.min(COMPACT.maxTile, Math.max(COMPACT.minTile, raw)));
  const fontSize = Math.round(Math.min(COMPACT.maxFont, Math.max(COMPACT.minFont, tileHeight / 2)));
  return { tileHeight, fontSize, columns, scrolls: raw < COMPACT.minTile };
}

/**
 * Width of each glyph in the narrow bold chord font, as a fraction of the font size. Slightly
 * generous on purpose: chord names are sized from this alone, so it must not underestimate.
 */
const WIDE_GLYPHS = new Set(['m', 'M', '♯', '♭', '°', 'ø', 'Δ', 'W']);
const THIN_GLYPHS = new Set(['/', '1', 'i', 'j', 'l', 'I', '(', ')', ' ', '.', ',', '+', '-']);

/** Estimated width of `text` at a font size of 1. */
export function chordTextWidth(text: string): number {
  return [...text].reduce((sum, glyph) => sum + (WIDE_GLYPHS.has(glyph) ? 0.8 : THIN_GLYPHS.has(glyph) ? 0.35 : 0.58), 0);
}

/** The largest font size up to `maxSize` at which `text` fits in `width` on one line. */
export function fitFontSize(text: string, maxSize: number, width: number, minSize = 9): number {
  if (width <= 0) return maxSize;
  const fit = width / Math.max(0.58, chordTextWidth(text));
  return Math.max(minSize, Math.min(maxSize, Math.floor(fit)));
}
