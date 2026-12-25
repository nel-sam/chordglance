import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { Song } from '../../models/chords';
import { SongSections } from '../../models/enums';
import { LIBRARY_STORAGE_KEY } from '../../services/songService';
import { readStored, renderApp, resetAppData } from '../../test-utils/renderApp';

// Pasting chords is a Pro feature; free.test checks the upgrade prompt.
jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: true }));

const SHEET = `Scarborough Fair - Traditional
Key: Am

[Verse]
Am         G      Am
Are you going to Scarborough Fair?
C      Am   D     Am
Parsley, sage, rosemary and thyme

[Chorus] x2
| F | G | Am |`;

beforeEach(async () => {
  await resetAppData();
});

async function customSongs(): Promise<Song[]> {
  const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: Song[] };
  return library.songs.filter((song) => song.sourceType === 'custom');
}

async function paste(text: string) {
  fireEvent.press(await screen.findByLabelText(/^Paste chords\. /));
  fireEvent.changeText(await screen.findByLabelText('Chord sheet'), text);
  await act(async () => {
    fireEvent.press(screen.getByText('Import'));
  });
}

describe('Paste chords', () => {
  it('fills in a new song from a pasted chord sheet, ready to check and save', async () => {
    const app = renderApp('/add-songs');
    await paste(SHEET);

    // It opens the Sections tab with a note to check the result.
    expect(await screen.findByText('Added 2 sections. Check them, then save.')).toBeTruthy();
    expect(screen.getByLabelText('Section type: Verse. Change')).toBeTruthy();
    expect(screen.getByLabelText('Amin, bar 1')).toBeTruthy();
    expect(screen.queryByTestId('paste-chords-sheet')).toBeNull();

    fireEvent.press(screen.getByText('Details'));
    expect(screen.getByLabelText('Song title').props.value).toBe('Scarborough Fair');
    expect(screen.getByLabelText('Artist').props.value).toBe('Traditional');

    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    const [song] = await customSongs();
    expect(song).toMatchObject({ name: 'Scarborough Fair', artist: 'Traditional', originalKey: { root: 'A', mode: 'minor' } });
    expect(song.sections.map((section) => section.label)).toEqual([[SongSections.Verse], [SongSections.Chorus]]);
    expect(song.sections[0].measures).toBeUndefined();
    expect(song.sections[1].measures).toEqual([1, 1, 1]);
    expect(song.arrangement).toEqual([
      { sectionId: song.sections[0].id },
      { sectionId: song.sections[1].id, repeat: 2 },
    ]);
  });

  it('keeps a title already typed, and says when chords were simplified', async () => {
    renderApp('/add-songs');
    fireEvent.changeText(await screen.findByLabelText('Song title'), 'My jam');
    await paste('E5 A5 B5');
    expect(await screen.findByText('Added 1 section. Check it, then save. 3 chords were simplified to the closest ones the app can show.')).toBeTruthy();
    fireEvent.press(screen.getByText('Details'));
    expect(screen.getByLabelText('Song title').props.value).toBe('My jam');
  });

  it('stays open with a hint when the text has no chords', async () => {
    renderApp('/add-songs');
    await paste('Just some lyrics\nwith no chords');
    expect(await screen.findByText(/^No chords found\./)).toBeTruthy();
    expect(screen.getByTestId('paste-chords-sheet')).toBeTruthy();
    expect(screen.getByLabelText('Song title').props.value).toBe('');
  });

  it('keeps Import off until something is pasted, and warns before replacing chords', async () => {
    renderApp('/add-songs');
    fireEvent.press(await screen.findByLabelText(/^Paste chords\. /));
    expect(screen.getByRole('button', { name: 'Import' }).props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.queryByText('This replaces the sections you\'ve added.')).toBeNull();
    fireEvent.changeText(screen.getByLabelText('Chord sheet'), 'G C');
    await act(async () => {
      fireEvent.press(screen.getByText('Import'));
    });

    fireEvent.press(screen.getByText('Details'));
    fireEvent.press(await screen.findByLabelText(/^Paste chords\. /));
    expect(await screen.findByText('This replaces the sections you\'ve added.')).toBeTruthy();
  });

  it('asks before leaving with an unsaved import', async () => {
    renderApp('/add-songs');
    await paste('G C D');
    fireEvent.press(screen.getByLabelText('Close'));
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
  });

  it('divides a sheet without headings into parts, typing the intro and outro', async () => {
    renderApp('/add-songs');
    await paste(`True Love - Someone

C G Am F

C        G
sung line
Am       F
sung line

F G C`);
    expect(await screen.findByText('Added 3 sections. Check them, then save.')).toBeTruthy();
    // The intro opens; the sung part has no type yet, and the outro follows.
    expect(screen.getByLabelText('Section type: Intro. Change')).toBeTruthy();
    expect(screen.getByLabelText(/^Section 2: C G Amin F\. Open to edit$/)).toBeTruthy();
    expect(screen.getByLabelText(/^Outro: F G C\. Open to edit$/)).toBeTruthy();
  });

  it('moves chosen chords into a new section and asks for its type', async () => {
    const app = renderApp('/add-songs');
    await paste('My Song - Me\nG C D Em C D G');
    expect(await screen.findByLabelText('Section type: No type. Change')).toBeTruthy();

    // Choose chords 4 to 6 (Em C D).
    fireEvent.press(screen.getByLabelText('Emin, bar 4'));
    fireEvent.press(screen.getByText('Move to new section'));
    expect(await screen.findByText('Tap the last chord to move. Moving 1 chord.')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('D, bar 6'));
    expect(screen.getByText('Tap the last chord to move. Moving 3 chords.')).toBeTruthy();
    expect(screen.getByLabelText('C, bar 5').props.accessibilityState).toMatchObject({ selected: true });
    fireEvent.press(screen.getByText('Move'));

    // The type sheet opens for the new section.
    fireEvent.press(await screen.findByRole('checkbox', { name: 'Chorus' }));
    fireEvent.press(screen.getByText('Done'));
    expect(await screen.findByLabelText('Section type: Chorus. Change')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    const [song] = await customSongs();
    expect(song.sections.map((section) => [section.label, section.chords.map((chord) => chord.root).join(' ')])).toEqual([
      [[], 'G C D'],
      [[SongSections.Chorus], 'E C D'],
      [[], 'G'],
    ]);
  });

  it('cancels a move, and will not move a whole section', async () => {
    renderApp('/add-songs');
    await paste('G C');
    fireEvent.press(await screen.findByLabelText('G, bar 1'));
    fireEvent.press(screen.getByText('Move to new section'));
    fireEvent.press(screen.getByLabelText('C, bar 2'));
    expect(screen.getByText(/^That's the whole section\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Move' }).props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(screen.getByText('Cancel'));
    expect(screen.getByText('Move to new section')).toBeTruthy();
    expect(screen.getAllByTestId('open-section')).toHaveLength(1);
  });

  it('joins a section with the next one', async () => {
    const app = renderApp('/add-songs');
    await paste('My Song - Me\nAm C\n\nG D\n\nG C');
    // Three chord-only blocks: Intro, Instrumental, Outro. The Intro opens first.
    expect(await screen.findByLabelText('Section type: Intro. Change')).toBeTruthy();
    fireEvent.press(screen.getByText('Join with next section'));
    expect(await screen.findByLabelText('D, bar 4')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    const [song] = await customSongs();
    expect(song.sections.map((section) => [section.label, section.chords.map((chord) => chord.root).join(' ')])).toEqual([
      [[SongSections.Intro], 'A C G D'],
      [[SongSections.Outro], 'G C'],
    ]);
  });

  it('offers no join on the last section', async () => {
    renderApp('/add-songs');
    await paste('G C');
    expect(await screen.findByLabelText('G, bar 1')).toBeTruthy();
    expect(screen.queryByText('Join with next section')).toBeNull();
  });

  it('is only offered for new songs', async () => {
    renderApp('/add-songs?id=3');
    expect(await screen.findByLabelText('Song title')).toBeTruthy();
    expect(screen.queryByLabelText(/^Paste chords\. /)).toBeNull();
  });
});
