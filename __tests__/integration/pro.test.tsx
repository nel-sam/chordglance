import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { bundledSongs } from '../../state/data';
import { SETLISTS_STORAGE_KEY } from '../../services/setlistService';
import { LIBRARY_STORAGE_KEY } from '../../services/songService';
import { customSongs, readStored, renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: true }));

beforeEach(async () => {
  await resetAppData();
});

describe('Pro tier, songs', () => {
  it('has no song limit', async () => {
    await resetAppData({
      [LIBRARY_STORAGE_KEY]: {
        version: 1,
        songs: [...bundledSongs, ...customSongs(5)],
        knownBundledIds: bundledSongs.map((song) => song.id),
      },
    });
    const app = renderApp('/');
    expect(await screen.findByText('Custom 5')).toBeTruthy();
    expect(screen.queryByText(/free songs used/)).toBeNull();

    fireEvent.press(screen.getByText('Add a song'));
    await waitFor(() => expect(app.getPathname()).toBe('/add-songs'));
    expect(screen.queryByText('Your songbook is growing!')).toBeNull();
  });
});

describe('Pro tier, setlists', () => {
  it('creates a setlist, adds and reorders songs, and plays through it', async () => {
    const app = renderApp('/setlists');
    expect(screen.queryByText(/Setlists are a Pro feature/)).toBeNull();

    fireEvent.press(await screen.findByText('New setlist'));
    fireEvent.changeText(await screen.findByLabelText('Setlist name'), 'Friday');
    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });
    await waitFor(() => expect(app.getPathname()).toMatch(/^\/setlists\/setlist-/));

    fireEvent.press(await screen.findByText('Add songs'));
    const addSong = await screen.findByLabelText('Add House of the Rising Sun');
    await act(async () => {
      fireEvent.press(addSong);
    });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add Scarborough Fair'));
    });
    fireEvent.press(screen.getByText('Done'));

    // Move Scarborough Fair above House of the Rising Sun.
    await act(async () => {
      fireEvent.press(screen.getAllByLabelText('Move up')[1]);
    });
    const stored = (await readStored(SETLISTS_STORAGE_KEY)) as { setlists: { name: string; songIds: number[] }[] };
    expect(stored.setlists[0]).toMatchObject({ name: 'Friday', songIds: [2, 1] });

    fireEvent.press(screen.getByText('Play'));
    expect(await screen.findByText('Friday · 1/2')).toBeTruthy();
    expect(screen.getAllByText('Traditional').length).toBeGreaterThan(0);

    fireEvent.press(screen.getByText('Next'));
    expect(await screen.findByText('Friday · 2/2')).toBeTruthy();
    expect(screen.getAllByText('Traditional').length).toBeGreaterThan(0);
    expect(screen.queryByText('Next')).toBeNull();
  });

  it('deleting a setlist keeps its songs', async () => {
    await resetAppData({
      [SETLISTS_STORAGE_KEY]: {
        version: 1,
        setlists: [{ id: 'gig', name: 'Gig', songIds: [1, 2], createdAt: '2026-01-01', updatedAt: '2026-01-01' }],
      },
    });
    renderApp('/setlists');
    fireEvent.press(await screen.findByLabelText('Delete Gig'));
    const confirmDelete = await screen.findByText('Delete');
    await act(async () => {
      fireEvent.press(confirmDelete);
    });
    expect(await screen.findByText('No setlists yet')).toBeTruthy();
    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: { id: number }[] };
    expect(library.songs.map((song) => song.id)).toEqual(expect.arrayContaining([1, 2]));
  });
});

describe('Pro tier, custom sections', () => {
  it('creates a custom section type in the editor', async () => {
    renderApp('/add-songs');
    fireEvent.press(await screen.findByText('Sections'));
    fireEvent.press(await screen.findByLabelText('Section type: Verse. Change'));
    fireEvent.press(await screen.findByLabelText('New type'));
    fireEvent.changeText(await screen.findByLabelText('Section type name'), 'Breakdown');
    await act(async () => {
      fireEvent.press(screen.getByText('Add'));
    });
    expect(await screen.findAllByText(/Breakdown/)).not.toHaveLength(0);
    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { customSectionTypes: string[] };
    expect(library.customSectionTypes).toEqual(['Breakdown']);
  });
});
