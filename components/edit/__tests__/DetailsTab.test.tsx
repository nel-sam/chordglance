import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import '../../../translations/i18n';
import { DetailsTab } from '../DetailsTab';
import { SongDraft, songToDraft } from '../editModel';

/** Renders the tab with real state, and reports every draft it produces. */
function renderDetails(initial: Partial<SongDraft> = {}, problem?: string) {
  const drafts: SongDraft[] = [];
  function Harness() {
    const [draft, setDraft] = useState<SongDraft>({ ...songToDraft(undefined), ...initial });
    return (
      <DetailsTab
        draft={draft}
        problem={problem}
        onChange={(changes) => {
          const next = { ...draft, ...changes };
          drafts.push(next);
          setDraft(next);
        }}
      />
    );
  }
  render(<Harness />);
  return { latest: () => drafts[drafts.length - 1] };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('DetailsTab', () => {
  it('edits the title, artist and notes', () => {
    const { latest } = renderDetails();
    fireEvent.changeText(screen.getByLabelText('Song title'), 'Wonderwall');
    fireEvent.changeText(screen.getByLabelText('Artist'), 'Oasis');
    fireEvent.changeText(screen.getByLabelText('Notes (optional)'), 'Capo 2');
    expect(latest()).toMatchObject({ name: 'Wonderwall', artist: 'Oasis', notes: 'Capo 2' });
  });

  it('shows a problem message as an alert', () => {
    renderDetails({}, 'Give the song a title.');
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Give the song a title.')).toBeTruthy();
  });

  it('turns the accidental and mode on only once a key is chosen', () => {
    renderDetails();
    expect(screen.getByLabelText('Sharp').props.accessibilityState).toMatchObject({ disabled: true });

    fireEvent.press(screen.getByLabelText('Key of E'));
    expect(screen.getByLabelText('Key of E').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('Sharp').props.accessibilityState).toMatchObject({ disabled: false });
    // With a key chosen, natural is the selected accidental.
    expect(screen.getByLabelText('Natural').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('chooses a key with an accidental and mode, and clears it by tapping the root again', () => {
    const { latest } = renderDetails();
    fireEvent.press(screen.getByLabelText('Key of B'));
    fireEvent.press(screen.getByLabelText('Flat'));
    fireEvent.press(screen.getByText('Minor'));
    expect(latest()).toMatchObject({ keyRoot: 'B', keyAccidental: '♭', keyMode: 'minor' });

    // Tapping the selected accidental, or natural, removes it.
    fireEvent.press(screen.getByLabelText('Flat'));
    expect(latest().keyAccidental).toBeUndefined();
    fireEvent.press(screen.getByLabelText('Sharp'));
    fireEvent.press(screen.getByLabelText('Natural'));
    expect(latest().keyAccidental).toBeUndefined();

    fireEvent.press(screen.getByLabelText('Key of B'));
    expect(latest().keyRoot).toBeNull();
  });

  it('sets the time signature and clears it with a second tap', () => {
    const { latest } = renderDetails();
    fireEvent.press(screen.getByText('6/8'));
    expect(latest().timeSignature).toBe('6/8');
    fireEvent.press(screen.getByText('6/8'));
    expect(latest().timeSignature).toBeNull();
  });

  it('steps the tempo up from 120 when it is empty', () => {
    const { latest } = renderDetails();
    fireEvent.press(screen.getByLabelText('Faster'));
    expect(latest().tempo).toBe('120');
    fireEvent.press(screen.getByLabelText('Faster'));
    expect(latest().tempo).toBe('121');
    fireEvent.press(screen.getByLabelText('Slower'));
    expect(latest().tempo).toBe('120');
  });

  it('starts stepping down from 120 too', () => {
    const { latest } = renderDetails();
    fireEvent.press(screen.getByLabelText('Slower'));
    expect(latest().tempo).toBe('120');
  });

  it('does not go past the tempo limits', () => {
    const { latest } = renderDetails({ tempo: '999' });
    fireEvent.press(screen.getByLabelText('Faster'));
    expect(latest().tempo).toBe('999');
    fireEvent.changeText(screen.getByLabelText('Tempo in BPM (optional)'), '1');
    fireEvent.press(screen.getByLabelText('Slower'));
    expect(latest().tempo).toBe('1');
  });

  it('keeps only up to three digits in the tempo field', () => {
    const { latest } = renderDetails();
    fireEvent.changeText(screen.getByLabelText('Tempo in BPM (optional)'), '12a34');
    expect(latest().tempo).toBe('123');
  });

  it('sets the tempo from taps', () => {
    const now = jest.spyOn(Date, 'now');
    const { latest } = renderDetails();
    const tap = screen.getByLabelText('Tap tempo. Tap in time to set the BPM.');

    now.mockReturnValue(10_000);
    fireEvent.press(tap);
    expect(latest()).toBeUndefined(); // one tap is not a tempo yet
    now.mockReturnValue(10_500);
    fireEvent.press(tap);
    expect(latest().tempo).toBe('120');
    now.mockReturnValue(11_000);
    fireEvent.press(tap);
    expect(latest().tempo).toBe('120');

    // A long pause starts counting again.
    now.mockReturnValue(20_000);
    fireEvent.press(tap);
    now.mockReturnValue(21_000);
    fireEvent.press(tap);
    expect(latest().tempo).toBe('60');
  });
});
