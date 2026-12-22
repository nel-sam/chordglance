import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { Song } from '../../../models/chords';
import { SongSections } from '../../../models/enums';
import { JazzChartView, sectionLetter } from '../JazzChartView';
import '../../../translations/i18n';

const bars = { chords: [{ root: 'C' as const }, { root: 'F' as const }, { root: 'G' as const }], measures: [1, 1, 1] };

function song(repeat?: number): Song {
  return {
    id: 1000,
    name: 'Test',
    artist: 'Me',
    sourceType: 'custom',
    sections: [{ id: 'a', label: [SongSections.Verse], ...bars, repeat }],
  };
}

describe('JazzChartView', () => {
  it('draws repeat signs for a repeating section, without a count for ×2', () => {
    render(<JazzChartView song={song(2)} />);
    expect(screen.getByTestId('repeat-start')).toBeTruthy();
    expect(screen.getByTestId('repeat-end')).toBeTruthy();
    expect(screen.queryByText('×2')).toBeNull();
    expect(screen.queryByTestId('double-bar')).toBeNull();
  });

  it('shows the play count when a section repeats more than twice', () => {
    render(<JazzChartView song={song(3)} />);
    expect(screen.getByText('×3')).toBeTruthy();
  });

  it('ends a section that does not repeat with a double bar line', () => {
    render(<JazzChartView song={song()} />);
    expect(screen.getByTestId('double-bar')).toBeTruthy();
    expect(screen.queryByTestId('repeat-start')).toBeNull();
  });

  it('letters sections A, B, C…', () => {
    expect([0, 1, 25, 26].map(sectionLetter)).toEqual(['A', 'B', 'Z', 'AA']);
  });
});
