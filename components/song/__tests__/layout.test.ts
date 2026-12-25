import { describe, expect, it } from '@jest/globals';

import { sectionAbbreviation, sectionTone, sliceCorners } from '../../../constants/theme';
import { SongSections } from '../../../models/enums';
import { bundledSongs } from '../../../state/data';
import { chordTextWidth, compactLayout, fitFontSize, sectionTiles, segmentWidths, structureSegments } from '../layout';

const chord = { root: 'C' as const };

describe('sectionTiles', () => {
  it('gives one tile per bar and shares a tile between chords in one bar', () => {
    const tiles = sectionTiles({ chords: [chord, chord, chord], measures: [1, 2] });
    expect(tiles.map((bar) => bar.length)).toEqual([1, 2]);
  });

  it('gives each chord its own tile when bar lines are off', () => {
    expect(sectionTiles({ chords: [chord, chord, chord] })).toHaveLength(3);
  });
});

describe('structureSegments', () => {
  it('follows the arrangement and splits ×3 into three segments', () => {
    const amazingGrace = bundledSongs.find((song) => song.id === 3)!;
    const segments = structureSegments(amazingGrace);
    expect(segments).toHaveLength(3);
    expect(segments.every((segment) => segment.weight === 16)).toBe(true);
  });

  it('uses the sections in order without an arrangement, counting chords when bars are off', () => {
    const scarborough = bundledSongs.find((song) => song.id === 2)!;
    expect(structureSegments(scarborough).map((segment) => [segment.section.id, segment.weight])).toEqual([
      ['scarborough-verse', 14],
    ]);
  });

  it('multiplies by the section\'s own play count', () => {
    const segments = structureSegments({
      sections: [{ id: 'a', label: [SongSections.Verse], chords: [chord, chord], repeat: 2 }],
    });
    expect(segments[0].weight).toBe(4);
  });
});

describe('segmentWidths', () => {
  it('splits the width by weight with a gap of 3', () => {
    const { widths, gap } = segmentWidths([1, 3], 103);
    expect(gap).toBe(3);
    expect(widths).toEqual([25, 75]);
  });

  it('keeps every segment at least 6 wide', () => {
    const { widths } = segmentWidths([1, 1000], 200);
    expect(widths[0]).toBe(6);
    expect(widths[0] + widths[1] + 3).toBeCloseTo(200);
  });

  it('shrinks the gap to 1 when the strip would not fit', () => {
    const { gap, widths } = segmentWidths(new Array(30).fill(1), 220);
    expect(gap).toBe(1);
    expect(widths.reduce((a, b) => a + b, 0) + 29).toBeCloseTo(220);
  });
});

describe('compactLayout', () => {
  it('caps the tile at 80 when there is plenty of room', () => {
    const layout = compactLayout([{ tiles: 4 }], 800);
    expect(layout).toEqual({ tileHeight: 80, fontSize: 38, columns: [4], scrolls: false });
  });

  it('divides the space between all tile rows', () => {
    // 5 sections × (22 + 6) + 4 × 12 = 188; 5 rows; (488 - 188) / 5 = 60
    const layout = compactLayout(new Array(5).fill({ tiles: 4 }), 488);
    expect(layout.tileHeight).toBe(60);
    expect(layout.fontSize).toBe(30);
    expect(layout.scrolls).toBe(false);
  });

  it('uses eight tiles a row for long sections before scrolling', () => {
    const layout = compactLayout([{ tiles: 16 }, { tiles: 4 }], 220);
    expect(layout.columns).toEqual([8, 4]);
  });

  it('scrolls at the minimum size when nothing else fits', () => {
    const layout = compactLayout(new Array(10).fill({ tiles: 16 }), 300);
    expect(layout.tileHeight).toBe(44);
    expect(layout.fontSize).toBe(22);
    expect(layout.scrolls).toBe(true);
  });
});

describe('fitFontSize', () => {
  it('shrinks long chord names instead of cutting them', () => {
    expect(fitFontSize('C', 38, 80)).toBe(38);
    expect(fitFontSize('F♯m7♭5', 38, 70)).toBeLessThan(38);
  });

  it('keeps the estimated width inside the box', () => {
    for (const chord of ['C', 'A7', 'F♯m7♭5', 'Dmaj13/F♯', 'B♭m11']) {
      for (const width of [40, 70, 120]) {
        const size = fitFontSize(chord, 40, width, 1);
        expect(chordTextWidth(chord) * size).toBeLessThanOrEqual(width);
      }
    }
  });

  it('counts wide glyphs as wider than plain letters and digits', () => {
    expect(chordTextWidth('Cm')).toBeGreaterThan(chordTextWidth('C7'));
    expect(chordTextWidth('C/G')).toBeLessThan(chordTextWidth('CmG'));
  });

  it('never goes below the minimum size or uses the full size when unmeasured', () => {
    expect(fitFontSize('Dmaj13/F♯', 38, 10)).toBe(9);
    expect(fitFontSize('Dmaj13/F♯', 38, 0)).toBe(38);
  });
});

describe('section tones', () => {
  it('maps section types to tones', () => {
    expect(sectionTone({ label: [SongSections.Verse] })).toBe('verse');
    expect(sectionTone({ label: [SongSections.PreChorus] })).toBe('preChorus');
    expect(sectionTone({ label: [SongSections.Chorus] })).toBe('chorus');
    expect(sectionTone({ label: [SongSections.Solo] })).toBe('feature');
    expect(sectionTone({ label: [SongSections.Instrumental] })).toBe('feature');
    expect(sectionTone({ label: [SongSections.Interlude] })).toBe('neutral');
    expect(sectionTone({ label: [] })).toBe('neutral');
  });

  it('abbreviates section types for the map', () => {
    expect(sectionAbbreviation({ label: [SongSections.Instrumental] })).toBe('In');
    expect(sectionAbbreviation({ label: [SongSections.Interlude] })).toBe('Il');
    expect(sectionAbbreviation({ label: [], customName: 'breakdown' })).toBe('B');
  });
});

describe('sliceCorners', () => {
  it('rounds only the outer corners of a group', () => {
    expect(sliceCorners(0, 4, 4, 14)).toMatchObject({ borderTopLeftRadius: 14, borderTopRightRadius: 4, borderBottomLeftRadius: 14 });
    expect(sliceCorners(3, 4, 4, 14)).toMatchObject({ borderTopRightRadius: 14, borderBottomRightRadius: 14, borderTopLeftRadius: 4 });
  });
});
