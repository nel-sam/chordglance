import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import i18n from 'i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '../../../translations/i18n';
import { sectionToneColors } from '../../../constants/Colors';
import { Chord } from '../../../models/chords';
import { ChordPickerMode, ChordPickerSheet, describeChord, getAllowedExtensions } from '../ChordPickerSheet';

const tone = sectionToneColors.dark.verse;
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function renderPicker(mode: ChordPickerMode, songChords: Chord[] = []) {
  const onAdd = jest.fn();
  const onUpdate = jest.fn();
  const onClose = jest.fn();
  const view = render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ChordPickerSheet visible mode={mode} songChords={songChords} tone={tone} onAdd={onAdd} onUpdate={onUpdate} onClose={onClose} />
    </SafeAreaProvider>,
  );
  return { ...view, onAdd, onUpdate, onClose };
}

const addMode: ChordPickerMode = { kind: 'add', barLines: true, showSameBar: true };
const preview = () => screen.getByTestId('chord-preview');
/** Extension and beats share some labels; the extension grid comes first. */
const extension = (label: string) => screen.getAllByText(label)[0];
const beats = (label: string) => screen.getAllByText(label).slice(-1)[0];

describe('getAllowedExtensions', () => {
  it('limits extensions to the ones that make sense for each type', () => {
    expect(getAllowedExtensions('sus')).toEqual(['2', '4']);
    expect(getAllowedExtensions('min')).toEqual(['6', '7', '9', '11', '13']);
    expect(getAllowedExtensions('maj')).toEqual(['7', '9', '11', '13']);
    expect(getAllowedExtensions('dim')).toEqual(['7']);
    expect(getAllowedExtensions('aug')).toEqual(['7']);
    expect(getAllowedExtensions(undefined)).toContain('♭5');
    expect(getAllowedExtensions('add')).toContain('9');
  });
});

describe('describeChord', () => {
  it('reads a chord out in words', () => {
    const t = i18n.t.bind(i18n);
    expect(describeChord({ root: 'E', quality: 'min', extension: '7' }, t)).toBe('E minor 7');
    expect(describeChord({ root: 'B', accidental: '♭' }, t)).toBe('B flat');
    expect(describeChord({ root: 'C', bass: { root: 'G' } }, t)).toBe('C over G');
    expect(describeChord({ root: 'F', accidental: '♯', bass: { root: 'C', accidental: '♯' } }, t)).toBe('F sharp over C sharp');
  });
});

describe('ChordPickerSheet', () => {
  it('cannot add anything until a root is chosen', () => {
    const { onAdd } = renderPicker(addMode);
    expect(preview()).toHaveTextContent('—');
    fireEvent.press(screen.getByText('Add as new bar'));
    fireEvent.press(screen.getByText('Same bar'));
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('builds a chord from root, accidental, type, extension and beats', () => {
    const { onAdd } = renderPicker(addMode);
    fireEvent.press(screen.getByText('E'));
    fireEvent.press(screen.getByLabelText('Flat'));
    fireEvent.press(screen.getByText('m'));
    fireEvent.press(extension('7'));
    fireEvent.press(beats('2'));
    expect(screen.getByText('E flat minor 7')).toBeTruthy();

    fireEvent.press(screen.getByText('Add as new bar'));
    expect(onAdd).toHaveBeenCalledWith({ root: 'E', accidental: '♭', quality: 'min', extension: '7', beats: 2 }, 'new');
  });

  it('adds to the selected bar with "Same bar"', () => {
    const { onAdd } = renderPicker(addMode);
    fireEvent.press(screen.getByText('G'));
    fireEvent.press(screen.getByText('Same bar'));
    expect(onAdd).toHaveBeenCalledWith({ root: 'G' }, 'same');
  });

  it('offers only "Add chord" when the section has no bar lines', () => {
    renderPicker({ kind: 'add', barLines: false, showSameBar: false });
    expect(screen.queryByText('Same bar')).toBeNull();
    expect(screen.getByText('Add chord')).toBeTruthy();
  });

  it('disables extensions that do not fit the type, and drops one that stops fitting', () => {
    const { onAdd } = renderPicker(addMode);
    fireEvent.press(screen.getByText('C'));
    fireEvent.press(extension('♭5'));
    fireEvent.press(screen.getByText('sus'));
    expect(screen.getByText('♭5')).toBeTruthy();
    fireEvent.press(screen.getByText('Add as new bar'));
    // ♭5 is not allowed with sus, so it was removed.
    expect(onAdd).toHaveBeenLastCalledWith({ root: 'C', quality: 'sus' }, 'new');

    fireEvent.press(extension('6')); // disabled for sus: ignored
    fireEvent.press(screen.getByText('Add as new bar'));
    expect(onAdd).toHaveBeenLastCalledWith({ root: 'C', quality: 'sus' }, 'new');
  });

  it('sets and clears a bass note with its own accidental', () => {
    const { onAdd } = renderPicker(addMode);
    fireEvent.press(screen.getByText('D'));
    fireEvent.press(screen.getByLabelText('Bass note: same'));
    fireEvent.press(screen.getByLabelText('Bass note F'));
    // The bass accidental row is the second one on screen.
    fireEvent.press(screen.getAllByLabelText('Sharp')[1]);
    expect(screen.getByText('D over F sharp')).toBeTruthy();
    expect(screen.getByLabelText('Bass note: F♯')).toBeTruthy();
    fireEvent.press(screen.getByText('Add as new bar'));
    expect(onAdd).toHaveBeenLastCalledWith({ root: 'D', bass: { root: 'F', accidental: '♯' } }, 'new');

    fireEvent.press(screen.getAllByText('same')[0]);
    fireEvent.press(screen.getByText('Add as new bar'));
    expect(onAdd).toHaveBeenLastCalledWith({ root: 'D' }, 'new');
  });

  it('toggles beats off with a second tap', () => {
    const { onAdd } = renderPicker(addMode);
    fireEvent.press(screen.getByText('A'));
    fireEvent.press(beats('3'));
    fireEvent.press(beats('3'));
    fireEvent.press(screen.getByText('Add as new bar'));
    expect(onAdd).toHaveBeenCalledWith({ root: 'A' }, 'new');
  });

  it('reuses a chord already in the song, keeping the chosen beats', () => {
    const { onAdd } = renderPicker(addMode, [{ root: 'B', quality: 'min', extension: '7' }]);
    fireEvent.press(beats('4'));
    fireEvent.press(screen.getByLabelText('Use Bmin7'));
    fireEvent.press(screen.getByText('Add as new bar'));
    expect(onAdd).toHaveBeenCalledWith({ root: 'B', quality: 'min', extension: '7', beats: 4 }, 'new');
  });

  it('starts from the chord being changed and offers only "Update chord"', () => {
    const chord: Chord = { root: 'A', quality: 'min', bass: { root: 'G' }, beats: 2 };
    const { onUpdate } = renderPicker({ kind: 'change', chord });
    expect(preview()).toHaveTextContent('Amin/G');
    expect(screen.queryByText('Add as new bar')).toBeNull();

    fireEvent.press(screen.getByText('maj'));
    fireEvent.press(extension('7'));
    fireEvent.press(screen.getByText('Update chord'));
    expect(onUpdate).toHaveBeenCalledWith({ root: 'A', quality: 'maj', extension: '7', bass: { root: 'G' }, beats: 2 });
  });

  it('closes from the close button', () => {
    const { onClose } = renderPicker(addMode);
    fireEvent.press(screen.getAllByLabelText('Close').slice(-1)[0]);
    expect(onClose).toHaveBeenCalled();
  });
});
