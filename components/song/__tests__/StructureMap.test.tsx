import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import '../../../translations/i18n';
import { Song } from '../../../models/chords';
import { SongSections } from '../../../models/enums';
import { StructureMap } from '../StructureMap';

type Shape = Pick<Song, 'sections' | 'arrangement'>;

const song: Shape = {
  sections: [
    { id: 'v', label: [SongSections.Verse], chords: [{ root: 'C' }, { root: 'G' }] },
    { id: 'c', label: [SongSections.Chorus], chords: [{ root: 'F' }] },
    { id: 'x', label: [], customName: 'tag', chords: [{ root: 'D' }] },
  ],
  arrangement: [{ sectionId: 'v', repeat: 2 }, { sectionId: 'c' }, { sectionId: 'x' }],
};

function layout(width: number) {
  fireEvent(screen.getByTestId('map'), 'layout', { nativeEvent: { layout: { width, height: 36, x: 0, y: 0 } } });
}

function segmentWidths() {
  const strip = screen.getByTestId('map');
  return strip.children.map((child) => {
    const styles = (typeof child === 'string' ? [] : child.props.style) as ({ width?: number } | undefined)[];
    return styles.find((style) => style?.width !== undefined)!.width as number;
  });
}

describe('StructureMap', () => {
  it('describes the whole order to screen readers as one image', () => {
    render(<StructureMap song={song} size="full" testID="map" />);
    const map = screen.getByTestId('map');
    expect(map.props.accessibilityRole).toBe('image');
    expect(map.props.accessibilityLabel).toBe('Song structure: Verse, Verse, Chorus, tag');
  });

  it('draws nothing for a song with no sections', () => {
    render(<StructureMap song={{ sections: [] }} size="full" testID="map" />);
    expect(screen.queryByTestId('map')).toBeNull();
  });

  it('waits for its width before drawing segments', () => {
    render(<StructureMap song={song} size="full" testID="map" />);
    expect(screen.getByTestId('map').children).toHaveLength(0);
    layout(300);
    expect(screen.getByTestId('map').children).toHaveLength(4);
  });

  it('labels full-size segments with abbreviations, using the first letter of a custom type', () => {
    render(<StructureMap song={song} size="full" testID="map" />);
    layout(300);
    expect(screen.getAllByText('V')).toHaveLength(2);
    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.getByText('T')).toBeTruthy();
  });

  it('makes segments wider for longer sections', () => {
    render(<StructureMap song={song} size="full" testID="map" />);
    layout(300);
    const [verse, verseAgain, chorus] = segmentWidths();
    expect(verse).toBe(verseAgain);
    expect(verse).toBeGreaterThan(chorus);
  });

  it('hides labels that would not fit and never labels the list size', () => {
    const many: Shape = { sections: song.sections, arrangement: [{ sectionId: 'v', repeat: 12 }] };
    render(<StructureMap song={many} size="full" testID="map" />);
    layout(100);
    expect(screen.queryByText('V')).toBeNull();
    expect(screen.getByTestId('map').children).toHaveLength(12);

    render(<StructureMap song={song} size="list" testID="list-map" />);
    fireEvent(screen.getByTestId('list-map'), 'layout', { nativeEvent: { layout: { width: 300 } } });
    expect(screen.getByTestId('list-map').children).toHaveLength(4);
    expect(screen.queryAllByText('C')).toHaveLength(0);
  });

  it('follows the section order when there is no arrangement', () => {
    render(<StructureMap song={{ sections: song.sections }} size="full" testID="map" />);
    expect(screen.getByTestId('map').props.accessibilityLabel).toBe('Song structure: Verse, Chorus, tag');
  });
});
