import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { Song } from '../../models/chords';
import { SongSections } from '../../models/enums';
import { songService } from '../../services';
import { LIBRARY_STORAGE_KEY } from '../../services/songService';
import { readStored, renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: false }));

beforeEach(async () => {
  await resetAppData();
});

async function storedSong(id: number): Promise<Song> {
  const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: Song[] };
  return library.songs.find((song) => song.id === id)!;
}

async function save() {
  await act(async () => {
    fireEvent.press(screen.getByText('Save'));
  });
}

async function openSections(url: string) {
  const app = renderApp(url);
  fireEvent.press(await screen.findByText('Sections'));
  return app;
}

describe('Song editor, details', () => {
  it('saves the key, time signature and tempo, then returns to the song', async () => {
    const app = renderApp('/add-songs?id=3');
    fireEvent.press(await screen.findByLabelText('Key of D'));
    fireEvent.press(screen.getByLabelText('Sharp'));
    fireEvent.press(screen.getByText('Minor'));
    fireEvent.press(screen.getByText('4/4'));
    fireEvent.press(screen.getByLabelText('Faster'));
    fireEvent.changeText(screen.getByLabelText('Notes (optional)'), 'Slowly');
    await save();

    // Opened directly, so there is no screen to go back to: it shows the song.
    await waitFor(() => expect(app.getPathname()).toBe('/songs/3'));
    const song = await storedSong(3);
    expect(song.originalKey).toEqual({ root: 'D', accidental: '♯', mode: 'minor' });
    expect(song.timeSignature).toEqual({ beats: 4, unit: 4 });
    expect(song.tempo).toBe(120);
    expect(song.notes).toBe('Slowly');
    // Bundled songs stay bundled when edited.
    expect(song.sourceType).toBe('bundled');
  });

  it('removes the key when its root is tapped again', async () => {
    renderApp('/add-songs?id=3');
    fireEvent.press(await screen.findByLabelText('Key of G'));
    await save();
    expect((await storedSong(3)).originalKey).toBeUndefined();
  });

  it('opens on the tab named in the link', async () => {
    renderApp('/add-songs?id=4&tab=arrangement');
    expect(await screen.findByLabelText('Add Intro to the arrangement')).toBeTruthy();
  });
});

describe('Song editor, sections', () => {
  it('changes a chord in place', async () => {
    await openSections('/add-songs?id=4');
    fireEvent.press(await screen.findByLabelText('E7, bar 1'));
    fireEvent.press(screen.getByText('Change'));
    expect(await screen.findByText('Update chord')).toBeTruthy();
    fireEvent.press(screen.getByText('G'));
    fireEvent.press(screen.getByText('Update chord'));
    expect(await screen.findByLabelText('G7, bar 1')).toBeTruthy();

    await save();
    const intro = (await storedSong(4)).sections[0];
    expect(intro.chords[0]).toEqual({ root: 'G', extension: '7' });
    expect(intro.measures).toEqual([1, 1, 1, 2]);
  });

  it('deletes a chord and keeps the other bars', async () => {
    await openSections('/add-songs?id=4');
    fireEvent.press(await screen.findByLabelText('D7, bar 2'));
    fireEvent.press(screen.getByText('Delete'));
    await waitFor(() => expect(screen.queryByLabelText('D7, bar 2')).toBeNull());

    await save();
    const intro = (await storedSong(4)).sections[0];
    expect(intro.chords.map((chord) => chord.root)).toEqual(['E', 'A', 'A', 'E']);
    expect(intro.measures).toEqual([1, 1, 2]);
  });

  it('keeps Change, Split bar and Delete off until a chord is selected', async () => {
    await openSections('/add-songs?id=4');
    const change = await screen.findByText('Change');
    fireEvent.press(change);
    expect(screen.queryByText('Update chord')).toBeNull();
    fireEvent.press(screen.getByText('Delete'));
    await save();
    expect((await storedSong(4)).sections[0].chords).toHaveLength(5);
  });

  it('turns bar lines off, saving the section without measures', async () => {
    await openSections('/add-songs?id=4');
    const barLines = await screen.findByLabelText('Bar lines');
    await act(async () => {
      fireEvent(barLines, 'valueChange', false);
    });
    await save();
    expect((await storedSong(4)).sections[0].measures).toBeUndefined();
  });

  it('adds a section, sets its type, chords, play count and notes', async () => {
    await openSections('/add-songs?id=1');
    fireEvent.press(await screen.findByText('Add section'));
    fireEvent.press(await screen.findByLabelText('Section type: Verse. Change'));

    fireEvent.press(await screen.findByRole('checkbox', { name: 'Bridge' }));
    fireEvent.press(screen.getByRole('checkbox', { name: 'Verse' }));
    expect(screen.getByRole('checkbox', { name: 'Bridge' }).props.accessibilityState).toMatchObject({ checked: true });
    fireEvent.press(screen.getByText('Done'));

    fireEvent.press(await screen.findByLabelText('Add chord'));
    fireEvent.press(await screen.findByText('A'));
    fireEvent.press(screen.getByText('Add chord'));
    expect(await screen.findByLabelText('A, bar 1')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Play more times'));
    fireEvent.changeText(screen.getByLabelText('Section notes (optional)'), 'Build up');
    await save();

    const sections = (await storedSong(1)).sections;
    expect(sections).toHaveLength(3);
    expect(sections[2]).toMatchObject({
      label: [SongSections.Bridge],
      chords: [{ root: 'A' }],
      repeat: 2,
      notes: 'Build up',
    });
  });

  it('saves a section with no type, shown as "Section N"', async () => {
    await openSections('/add-songs?id=3');
    fireEvent.press(await screen.findByLabelText('Section type: Verse. Change'));
    const none = await screen.findByRole('checkbox', { name: 'No type' });
    expect(none.props.accessibilityState).toMatchObject({ checked: false });
    fireEvent.press(none);
    expect(screen.getByRole('checkbox', { name: 'No type' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole('checkbox', { name: 'Verse' }).props.accessibilityState).toMatchObject({ checked: false });
    fireEvent.press(screen.getByText('Done'));
    expect(await screen.findByLabelText('Section type: No type. Change')).toBeTruthy();
    expect(screen.getAllByText('Section 1').length).toBeGreaterThan(0);

    await save();
    expect((await storedSong(3)).sections[0].label).toEqual([]);
    expect(await screen.findByText('Section 1')).toBeTruthy();
  });

  it('opens a closed section when it is tapped', async () => {
    await openSections('/add-songs?id=4');
    fireEvent.press(await screen.findByLabelText(/^Outro: E7 D7 A7\. Open to edit$/));
    expect(await screen.findByLabelText('Section type: Outro. Change')).toBeTruthy();
    expect(screen.getByLabelText('E7, bar 1')).toBeTruthy();
  });

  it('removes a section and takes it out of the arrangement', async () => {
    await openSections('/add-songs?id=4');
    fireEvent.press(await screen.findByLabelText('Remove section'));
    // The next section opens instead.
    expect(await screen.findByLabelText('Section type: Verse / Solo. Change')).toBeTruthy();

    await save();
    const song = await storedSong(4);
    expect(song.sections.map((section) => section.id)).toEqual(['blues-chorus', 'blues-outro']);
    expect(song.arrangement?.map((entry) => entry.sectionId)).toEqual(['blues-chorus', 'blues-outro']);
  });

  it('shows new section types as a Pro feature on Free', async () => {
    await openSections('/add-songs?id=1');
    fireEvent.press(await screen.findByLabelText('Section type: Intro. Change'));
    fireEvent.press(await screen.findByLabelText('New type, part of Chord Glance Pro'));
    expect(await screen.findByText('Custom section types are part of Pro')).toBeTruthy();
    expect(screen.queryByLabelText('Section type name')).toBeNull();
  });
});

describe('Song editor, arrangement', () => {
  it('saves a changed arrangement', async () => {
    renderApp('/add-songs?id=4&tab=arrangement');
    fireEvent.press(await screen.findByLabelText('Remove Verse / Solo from the arrangement'));
    fireEvent.press(screen.getByLabelText('Add Intro to the arrangement'));
    fireEvent(screen.getByLabelText(/^Outro, 2 of 3/), 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } });
    await save();
    expect((await storedSong(4)).arrangement).toEqual([
      { sectionId: 'blues-outro' },
      { sectionId: 'blues-intro' },
      { sectionId: 'blues-intro' },
    ]);
  });
});

describe('Song editor, leaving', () => {
  it('closes at once when nothing changed', async () => {
    const app = renderApp('/songs/1');
    fireEvent.press(await screen.findByLabelText('Edit song'));
    await waitFor(() => expect(app.getPathname()).toBe('/add-songs'));
    fireEvent.press(await screen.findByLabelText('Close'));
    await waitFor(() => expect(app.getPathname()).toBe('/songs/1'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
  });

  it('returns to the list when a new song is closed without changes', async () => {
    const app = renderApp('/add-songs');
    fireEvent.press(await screen.findByLabelText('Close'));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });

  it('asks before going back with unsaved changes by any route', async () => {
    const app = renderApp('/songs/1');
    fireEvent.press(await screen.findByLabelText('Edit song'));
    await waitFor(() => expect(app.getPathname()).toBe('/add-songs'));
    fireEvent.changeText(await screen.findByLabelText('Song title'), 'Changed');

    // A back gesture goes through navigation, not the close button.
    act(() => router.back());
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
    expect(app.getPathname()).toBe('/add-songs');

    await act(async () => {
      fireEvent.press(screen.getByText('Discard'));
    });
    await waitFor(() => expect(app.getPathname()).toBe('/songs/1'));
    expect(songService.getSong(1)?.name).toBe('House of the Rising Sun');
  });

  it('does not ask after saving', async () => {
    const app = renderApp('/songs/1');
    fireEvent.press(await screen.findByLabelText('Edit song'));
    await waitFor(() => expect(app.getPathname()).toBe('/add-songs'));
    fireEvent.changeText(await screen.findByLabelText('Song title'), 'House of the Rising Sun (live)');
    await save();
    await waitFor(() => expect(app.getPathname()).toBe('/songs/1'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(await screen.findByText('House of the Rising Sun (live)')).toBeTruthy();
  });
});
