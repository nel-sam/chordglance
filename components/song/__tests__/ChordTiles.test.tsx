import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { sectionToneColors } from '../../../constants/Colors';
import { ChordTiles } from '../ChordTiles';

const tone = sectionToneColors.dark.verse;
const tiles = [['G'], ['C', 'D'], ['Em']];

describe('ChordTiles', () => {
  it('draws one tile per bar, with shared bars side by side', () => {
    render(<ChordTiles tiles={tiles} tone={tone} tileHeight={60} fontSize={30} />);
    expect(screen.getAllByTestId('chord-tile')).toHaveLength(3);
    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.getByText('D')).toBeTruthy();
  });

  it('is display only without onPressChord', () => {
    render(<ChordTiles tiles={tiles} tone={tone} tileHeight={60} fontSize={30} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('reports which chord of which bar was pressed, with custom labels', () => {
    const onPressChord = jest.fn();
    render(
      <ChordTiles
        tiles={tiles}
        tone={tone}
        tileHeight={60}
        fontSize={30}
        onPressChord={onPressChord}
        chordLabel={({ tile }, name) => `${name}, bar ${tile + 1}`}
      />,
    );
    fireEvent.press(screen.getByLabelText('D, bar 2'));
    expect(onPressChord).toHaveBeenCalledWith({ tile: 1, chord: 1 });
  });

  it('marks only the selected chord of a shared bar, and the whole of a single bar', () => {
    const props = { tiles, tone, tileHeight: 60, fontSize: 30, onPressChord: () => undefined };
    const { rerender } = render(<ChordTiles {...props} selected={{ tile: 1, chord: 0 }} />);
    expect(screen.getByLabelText('C').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText('D').props.accessibilityState).toEqual({ selected: false });

    rerender(<ChordTiles {...props} selected={{ tile: 0, chord: 0 }} />);
    expect(screen.getByLabelText('G').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText('C').props.accessibilityState).toEqual({ selected: false });
  });

  it('adds the trailing tile after the last bar', () => {
    render(<ChordTiles tiles={tiles} tone={tone} tileHeight={60} fontSize={30} trailing={<Text>add</Text>} />);
    expect(screen.getByText('add')).toBeTruthy();
  });

  it('sizes tiles from the measured width', () => {
    render(<ChordTiles testID="grid" tiles={tiles} tone={tone} tileHeight={60} fontSize={30} />);
    const widthOf = () =>
      (screen.getAllByTestId('chord-tile')[0].props.style as object[])
        .flat()
        .reduce<unknown>((found, style) => (style && 'width' in style ? (style as { width: unknown }).width : found), undefined);
    expect(widthOf()).toBe('23%');
    fireEvent(screen.getByTestId('grid'), 'layout', { nativeEvent: { layout: { width: 412 } } });
    // Four columns with 4-point gaps.
    expect(widthOf()).toBe(100);
  });
});
