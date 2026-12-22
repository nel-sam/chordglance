import { describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import '../../../translations/i18n';
import { ArrangementEntry } from '../../../models/chords';
import { bundledSongs } from '../../../state/data';
import { ArrangementTab, moveItem } from '../ArrangementTab';
import { SongDraft, songToDraft } from '../editModel';

const blues = bundledSongs.find((song) => song.id === 4)!;

/** Renders the tab with real state, and reports every arrangement it produces. */
function renderArrangement(initial: Partial<SongDraft> = {}) {
  const changes: ArrangementEntry[][] = [];
  const onDragStateChange = jest.fn();
  function Harness() {
    const [draft, setDraft] = useState<SongDraft>({ ...songToDraft(blues), ...initial });
    return (
      <ArrangementTab
        draft={draft}
        onDragStateChange={onDragStateChange}
        onChange={(arrangement) => {
          changes.push(arrangement);
          setDraft({ ...draft, arrangement });
        }}
      />
    );
  }
  render(<Harness />);
  return {
    latest: () => changes[changes.length - 1],
    order: () => changes[changes.length - 1].map((entry) => entry.sectionId),
    changes,
    onDragStateChange,
  };
}

function row(name: string) {
  return screen.getByLabelText(new RegExp(`^${name}, \\d+ of \\d+\\. Drag to reorder$`));
}

/** A touch history in the shape PanResponder reads, with one finger at `pageY`. */
function touch(pageY: number, timestamp: number, previousY = pageY) {
  return {
    nativeEvent: { touches: [{}], changedTouches: [{}], pageY, timestamp },
    touchHistory: {
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: timestamp,
      touchBank: [
        {
          touchActive: true,
          startPageX: 0,
          startPageY: 0,
          startTimeStamp: 0,
          currentPageX: 0,
          currentPageY: pageY,
          currentTimeStamp: timestamp,
          previousPageX: 0,
          previousPageY: previousY,
          previousTimeStamp: timestamp - 1,
        },
      ],
    },
  };
}

describe('moveItem', () => {
  it('moves one item and keeps the others in order', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('does not change the original list', () => {
    const items = ['a', 'b'];
    moveItem(items, 0, 1);
    expect(items).toEqual(['a', 'b']);
  });
});

describe('ArrangementTab', () => {
  it('lists the arrangement with play counts and a map of the song', () => {
    renderArrangement();
    expect(row('Intro')).toBeTruthy();
    expect(row('Verse / Solo')).toBeTruthy();
    expect(row('Outro')).toBeTruthy();
    expect(screen.getByText('×4')).toBeTruthy();
    expect(screen.getByLabelText(/^Song structure: Intro, Verse \/ Solo, Verse \/ Solo, Verse \/ Solo, Verse \/ Solo, Outro$/)).toBeTruthy();
  });

  it('reorders rows with the screen reader actions, ignoring moves past either end', () => {
    const { order, changes } = renderArrangement();
    fireEvent(row('Outro'), 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } });
    expect(order()).toEqual(['blues-intro', 'blues-outro', 'blues-chorus']);

    fireEvent(row('Intro'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(order()).toEqual(['blues-outro', 'blues-intro', 'blues-chorus']);

    fireEvent(row('Outro'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(changes).toHaveLength(2); // already first: nothing happens
    fireEvent(row('Verse / Solo'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
    expect(changes).toHaveLength(2); // already last
  });

  it('keeps the play count of a moved row', () => {
    const { latest } = renderArrangement();
    fireEvent(row('Verse / Solo'), 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } });
    expect(latest()[0]).toEqual({ sectionId: 'blues-chorus', repeat: 4 });
  });

  it('changes how many times a row is played, within 1 to 16', () => {
    const { latest } = renderArrangement({ arrangement: [{ sectionId: 'blues-intro' }] });
    const fewer = screen.getByLabelText('Play fewer times');
    expect(fewer.props.accessibilityState).toMatchObject({ disabled: true });

    fireEvent.press(screen.getByLabelText('Play more times'));
    expect(latest()).toEqual([{ sectionId: 'blues-intro', repeat: 2 }]);
    fireEvent.press(screen.getByLabelText('Play fewer times'));
    expect(latest()).toEqual([{ sectionId: 'blues-intro', repeat: 1 }]);
  });

  it('cannot go above 16 plays', () => {
    renderArrangement({ arrangement: [{ sectionId: 'blues-intro', repeat: 16 }] });
    expect(screen.getByLabelText('Play more times').props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('removes a row and adds sections to the end', () => {
    const { order } = renderArrangement();
    fireEvent.press(screen.getByLabelText('Remove Verse / Solo from the arrangement'));
    expect(order()).toEqual(['blues-intro', 'blues-outro']);

    fireEvent.press(screen.getByLabelText('Add Intro to the arrangement'));
    expect(order()).toEqual(['blues-intro', 'blues-outro', 'blues-intro']);
    expect(screen.getAllByLabelText(/^Intro, \d of 3/)).toHaveLength(2);
  });

  it('ignores arrangement entries for sections that no longer exist', () => {
    const { order } = renderArrangement({
      arrangement: [{ sectionId: 'gone' }, { sectionId: 'blues-intro' }],
    });
    expect(screen.queryAllByLabelText(/Drag to reorder$/)).toHaveLength(1);
    fireEvent.press(screen.getByLabelText('Add Outro to the arrangement'));
    expect(order()).toEqual(['blues-intro', 'blues-outro']);
  });

  it('names a section without a type by its number', () => {
    const draft = songToDraft(blues);
    draft.sections[0] = { ...draft.sections[0], label: [] };
    renderArrangement({ sections: draft.sections });
    expect(row('Section 1')).toBeTruthy();
  });

  it('moves a row by dragging its handle, and tells the screen while dragging', () => {
    const { order, onDragStateChange } = renderArrangement();
    const handle = row('Intro');

    act(() => {
      handle.props.onResponderGrant(touch(0, 100));
    });
    expect(onDragStateChange).toHaveBeenLastCalledWith(true);

    // Rows are 64 high with a gap of 6 until measured, so 140 points is two rows down.
    act(() => {
      handle.props.onResponderMove(touch(140, 200, 0));
    });
    act(() => {
      handle.props.onResponderRelease(touch(140, 300, 140));
    });

    expect(order()).toEqual(['blues-chorus', 'blues-outro', 'blues-intro']);
    expect(onDragStateChange).toHaveBeenLastCalledWith(false);
  });

  it('leaves the order alone when a drag ends where it started', () => {
    const { changes, onDragStateChange } = renderArrangement();
    const handle = row('Outro');
    act(() => {
      handle.props.onResponderGrant(touch(0, 100));
    });
    act(() => {
      handle.props.onResponderMove(touch(20, 200, 0));
    });
    act(() => {
      handle.props.onResponderRelease(touch(20, 300, 20));
    });
    expect(changes).toHaveLength(0);
    expect(onDragStateChange).toHaveBeenLastCalledWith(false);
  });
});
