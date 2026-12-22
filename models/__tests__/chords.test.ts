import { describe, expect, it } from '@jest/globals';
import { formatChord, getArrangement, getMeasures, hasExplicitArrangement, SongSection } from '../chords';

const section = (measures?: number[]): SongSection => ({
  id: 's',
  label: [],
  chords: [{ root: 'G' }, { root: 'A', quality: 'min' }, { root: 'D', extension: '7' }, { root: 'G' }],
  measures,
});

describe('getMeasures', () => {
  it('groups chords into bars, allowing several chords per bar', () => {
    expect(getMeasures(section([1, 2, 1]))!.map((bar) => bar.map(formatChord))).toEqual([
      ['G'], ['Amin', 'D7'], ['G'],
    ]);
  });

  it('returns undefined without bar information instead of guessing', () => {
    expect(getMeasures(section())).toBeUndefined();
    expect(getMeasures(section([]))).toBeUndefined();
  });

  it('ignores bar counts that do not match the chords', () => {
    expect(getMeasures(section([1, 1]))).toBeUndefined();
    expect(getMeasures(section([2, 0, 2]))).toBeUndefined();
    expect(getMeasures(section([1.5, 2.5]))).toBeUndefined();
  });
});

describe('formatChord', () => {
  it('keeps the existing notation and adds slash bass notes', () => {
    expect(formatChord({ root: 'E', quality: 'min' })).toBe('Emin');
    expect(formatChord({ root: 'B', accidental: '♭' })).toBe('B♭');
    expect(formatChord({ root: 'C', bass: { root: 'G' } })).toBe('C/G');
    expect(formatChord({ root: 'F', accidental: '♯', quality: 'dim', extension: '7' })).toBe('F♯dim7');
  });
});

describe('arrangement', () => {
  const sections = [section(), { ...section(), id: 't' }];

  it('falls back to section order', () => {
    expect(getArrangement({ sections })).toEqual([{ sectionId: 's' }, { sectionId: 't' }]);
    expect(hasExplicitArrangement({ sections })).toBe(false);
    expect(hasExplicitArrangement({ sections, arrangement: [] })).toBe(false);
  });

  it('uses the arrangement and skips unknown sections', () => {
    const arrangement = [{ sectionId: 't', repeat: 2 }, { sectionId: 'gone' }, { sectionId: 's' }];
    expect(getArrangement({ sections, arrangement })).toEqual([{ sectionId: 't', repeat: 2 }, { sectionId: 's' }]);
    expect(hasExplicitArrangement({ sections, arrangement })).toBe(true);
  });
});
