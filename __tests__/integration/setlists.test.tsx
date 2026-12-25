import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { bundledSongs } from '../../state/data';
import { SETLISTS_STORAGE_KEY } from '../../services/setlistService';
import { LIBRARY_STORAGE_KEY } from '../../services/songService';
import { readStored, renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: true }));

const gig = (songIds: number[]) => ({
  [SETLISTS_STORAGE_KEY]: {
    version: 1,
    setlists: [{ id: 'gig', name: 'Gig', songIds, createdAt: '2026-01-01', updatedAt: '2026-01-01' }],
  },
});

async function storedSetlists() {
  return ((await readStored(SETLISTS_STORAGE_KEY)) as { setlists: { id: string; name: string; songIds: number[] }[] }).setlists;
}

beforeEach(async () => {
  await resetAppData();
});

describe('Setlists screen, Pro', () => {
  it('says when there are no setlists yet', async () => {
    renderApp('/setlists');
    expect(await screen.findByText('No setlists yet')).toBeTruthy();
  });

  it('lists setlists with their song count and opens one', async () => {
    await resetAppData(gig([1, 2]));
    const app = renderApp('/setlists');
    expect(await screen.findByText('2 songs')).toBeTruthy();
    fireEvent.press(screen.getByText('Gig'));
    await waitFor(() => expect(app.getPathname()).toBe('/setlists/gig'));
    expect(await screen.findByText('House of the Rising Sun')).toBeTruthy();
  });

  it('renames a setlist, starting from its current name', async () => {
    await resetAppData(gig([1]));
    renderApp('/setlists');
    fireEvent.press(await screen.findByLabelText('Rename Gig'));
    expect(await screen.findByText('Rename setlist')).toBeTruthy();
    const field = screen.getByLabelText('Setlist name');
    expect(field.props.value).toBe('Gig');
    fireEvent.changeText(field, 'Big gig');
    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });
    expect(await screen.findByText('Big gig')).toBeTruthy();
    expect((await storedSetlists())[0].name).toBe('Big gig');
  });

  it('keeps a setlist when deleting is cancelled', async () => {
    await resetAppData(gig([1]));
    renderApp('/setlists');
    fireEvent.press(await screen.findByLabelText('Delete Gig'));
    expect(await screen.findByText('This deletes the setlist Gig. Its songs stay in your library.')).toBeTruthy();
    fireEvent.press(screen.getByText('Cancel'));
    await waitFor(() => expect(screen.queryByText('Delete setlist?')).toBeNull());
    expect(screen.getByText('Gig')).toBeTruthy();
    expect(await storedSetlists()).toHaveLength(1);
  });
});

describe('Setlist screen, Pro', () => {
  it('says when a setlist does not exist', async () => {
    renderApp('/setlists/nope');
    expect(await screen.findByText('Setlist not found.')).toBeTruthy();
  });

  it('cannot play an empty setlist', async () => {
    await resetAppData(gig([]));
    const app = renderApp('/setlists/gig');
    expect(await screen.findByText('This setlist has no songs yet.')).toBeTruthy();
    fireEvent.press(screen.getByText('Play'));
    expect(app.getPathname()).toBe('/setlists/gig');
  });

  it('moves a song down and removes one, saving each change', async () => {
    await resetAppData(gig([1, 2, 3]));
    renderApp('/setlists/gig');
    expect(await screen.findByText('House of the Rising Sun')).toBeTruthy();
    // The first song cannot move up, nor the last one down.
    expect(screen.getAllByLabelText('Move up')[0].props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getAllByLabelText('Move down')[2].props.accessibilityState).toMatchObject({ disabled: true });

    await act(async () => {
      fireEvent.press(screen.getAllByLabelText('Move down')[0]);
    });
    expect((await storedSetlists())[0].songIds).toEqual([2, 1, 3]);

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Remove Amazing Grace from the setlist'));
    });
    expect((await storedSetlists())[0].songIds).toEqual([2, 1]);
    expect(screen.queryByText('Amazing Grace')).toBeNull();
  });

  it('skips songs that were deleted from the library', async () => {
    await resetAppData({
      ...gig([1, 1000, 2]),
      [LIBRARY_STORAGE_KEY]: { version: 1, songs: bundledSongs, knownBundledIds: bundledSongs.map((song) => song.id) },
    });
    const app = renderApp('/setlists/gig');
    expect(await screen.findByText('House of the Rising Sun')).toBeTruthy();
    expect(screen.getAllByLabelText(/^Remove .* from the setlist$/)).toHaveLength(2);

    fireEvent.press(screen.getByText('Scarborough Fair'));
    await waitFor(() => expect(app.getPathname()).toBe('/songs/2'));
    expect(await screen.findByText('Gig · 2/2')).toBeTruthy();
  });

  it('does not add the same song twice', async () => {
    await resetAppData(gig([1]));
    renderApp('/setlists/gig');
    fireEvent.press(await screen.findByText('Add songs'));
    const addSong = await screen.findByLabelText('Add House of the Rising Sun');
    await act(async () => {
      fireEvent.press(addSong);
    });
    expect((await storedSetlists())[0].songIds).toEqual([1]);
  });
});
