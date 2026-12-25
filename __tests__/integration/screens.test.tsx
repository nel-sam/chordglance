import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { bundledSongs } from '../../state/data';
import { songService } from '../../services';
import { FAVORITES_STORAGE_KEY } from '../../services/favoritesService';
import { SETLISTS_STORAGE_KEY } from '../../services/setlistService';
import { SETTINGS_STORAGE_KEY } from '../../services/settingsService';
import { LIBRARY_STORAGE_KEY } from '../../services/songService';
import { customSongs, readStored, renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: false }));

const libraryWith = (extra: unknown[]) => ({
  [LIBRARY_STORAGE_KEY]: { version: 1, songs: [...bundledSongs, ...extra], knownBundledIds: bundledSongs.map((song) => song.id) },
});

beforeEach(async () => {
  await resetAppData();
});

describe('Song list', () => {
  it('deletes a song only after confirming, and forgets it as a favorite', async () => {
    await resetAppData({ ...libraryWith(customSongs(1)), [FAVORITES_STORAGE_KEY]: { version: 1, songIds: [1000] } });
    renderApp('/');
    expect(await screen.findByText('Custom 1')).toBeTruthy();
    expect(screen.getByText('1 of 5 free songs used')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Delete Custom 1'));
    expect(await screen.findByText('Delete song?')).toBeTruthy();
    expect(screen.getByText('This will remove Custom 1 from your songs.')).toBeTruthy();
    fireEvent.press(screen.getAllByText('Cancel').slice(-1)[0]);
    await waitFor(() => expect(screen.queryByText('Delete song?')).toBeNull());
    expect(screen.getByText('Custom 1')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Delete Custom 1'));
    const confirmDelete = (await screen.findAllByText('Delete')).slice(-1)[0];
    await act(async () => {
      fireEvent.press(confirmDelete);
    });
    await waitFor(() => expect(screen.queryByText('Custom 1')).toBeNull());
    expect(screen.getByText('0 of 5 free songs used')).toBeTruthy();
    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: { id: number }[] };
    expect(library.songs.some((song) => song.id === 1000)).toBe(false);
    await waitFor(async () => expect(await readStored(FAVORITES_STORAGE_KEY)).toMatchObject({ songIds: [] }));
  });

  it('lists favorites first, each group in library order', async () => {
    await resetAppData({ [FAVORITES_STORAGE_KEY]: { version: 1, songIds: [4, 2] } });
    renderApp('/');
    const order = () => screen.getAllByLabelText(/^Favorite /).map((button) => button.props.accessibilityLabel);
    await screen.findByLabelText('Favorite House of the Rising Sun');
    expect(order()).toEqual([
      'Favorite Scarborough Fair',
      'Favorite 12-Bar Blues in A',
      'Favorite House of the Rising Sun',
      'Favorite Amazing Grace',
      'Favorite When the Saints Go Marching In',
    ]);

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Favorite Amazing Grace'));
    });
    await waitFor(() =>
      expect(order()).toEqual([
        'Favorite Scarborough Fair',
        'Favorite Amazing Grace',
        'Favorite 12-Bar Blues in A',
        'Favorite House of the Rising Sun',
        'Favorite When the Saints Go Marching In',
      ]),
    );

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Favorite Scarborough Fair'));
    });
    await waitFor(() =>
      expect(order()).toEqual([
        'Favorite Amazing Grace',
        'Favorite 12-Bar Blues in A',
        'Favorite House of the Rising Sun',
        'Favorite Scarborough Fair',
        'Favorite When the Saints Go Marching In',
      ]),
    );
  });

  it('can delete a bundled song, and says so when the list is empty', async () => {
    await resetAppData({
      [LIBRARY_STORAGE_KEY]: { version: 1, songs: [bundledSongs[0]], knownBundledIds: bundledSongs.map((song) => song.id) },
    });
    renderApp('/');
    fireEvent.press(await screen.findByLabelText('Delete House of the Rising Sun'));
    const confirmDelete = (await screen.findAllByText('Delete')).slice(-1)[0];
    await act(async () => {
      fireEvent.press(confirmDelete);
    });
    expect(await screen.findByText('No songs yet')).toBeTruthy();
  });

  it('opens a song and the setlists', async () => {
    const app = renderApp('/');
    fireEvent.press(await screen.findByText('Scarborough Fair'));
    await waitFor(() => expect(app.getPathname()).toBe('/songs/2'));

    fireEvent.press(await screen.findByLabelText('Back'));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    fireEvent.press(await screen.findByLabelText('Setlists'));
    await waitFor(() => expect(app.getPathname()).toBe('/setlists'));
  });

  it('opens the settings', async () => {
    const app = renderApp('/');
    fireEvent.press(await screen.findByLabelText('Settings'));
    await waitFor(() => expect(app.getPathname()).toBe('/settings'));
  });
});

describe('Song screen', () => {
  it('shows the key, time signature and tempo, and the song notes', async () => {
    await resetAppData(libraryWith([{ ...customSongs(1)[0], tempo: 96, originalKey: { root: 'C', mode: 'minor' }, notes: 'Swing' }]));
    renderApp('/songs/1000');
    expect(await screen.findByText('Cm, 96 BPM')).toBeTruthy();
    expect(screen.getByText('Swing')).toBeTruthy();
  });

  it('marks a favorite from the song itself', async () => {
    renderApp('/songs/3');
    const star = await screen.findByLabelText('Favorite');
    await act(async () => {
      fireEvent.press(star);
    });
    expect(screen.getByLabelText('Favorite').props.accessibilityState).toMatchObject({ selected: true });
    expect(await readStored(FAVORITES_STORAGE_KEY)).toMatchObject({ songIds: [3] });
  });

  it('says when a song does not exist, and goes home from there', async () => {
    const app = renderApp('/songs/999');
    expect(await screen.findByText('Song not found.')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Back'));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });

  it('goes home from a song opened directly', async () => {
    const app = renderApp('/songs/1');
    fireEvent.press(await screen.findByLabelText('Back'));
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });

  it('opens in the view named in the link', async () => {
    renderApp('/songs/4?view=jazz');
    expect(await screen.findByTestId('chart-jazz')).toBeTruthy();
  });

  it('steps back and forward through a setlist, keeping the chosen view', async () => {
    await resetAppData({
      [SETLISTS_STORAGE_KEY]: {
        version: 1,
        setlists: [{ id: 'gig', name: 'Gig', songIds: [3, 999, 1], createdAt: '2026-01-01', updatedAt: '2026-01-01' }],
      },
    });
    // A song missing from the library is skipped.
    renderApp('/songs/1?setlistId=gig&position=1&view=table');
    expect(await screen.findByText('Gig · 2/2')).toBeTruthy();
    expect(screen.queryByText('Next')).toBeNull();

    fireEvent.press(screen.getByText('Previous'));
    expect(await screen.findByText('Gig · 1/2')).toBeTruthy();
    expect(screen.getByText('Amazing Grace')).toBeTruthy();
    expect(screen.getByTestId('chart-table')).toBeTruthy();
    expect(screen.queryByText('Previous')).toBeNull();
  });

  it('shows no setlist bar when the position does not match the song', async () => {
    await resetAppData({
      [SETLISTS_STORAGE_KEY]: {
        version: 1,
        setlists: [{ id: 'gig', name: 'Gig', songIds: [3, 1], createdAt: '2026-01-01', updatedAt: '2026-01-01' }],
      },
    });
    renderApp('/songs/1?setlistId=gig&position=0');
    expect(await screen.findByText('House of the Rising Sun')).toBeTruthy();
    expect(screen.queryByText(/Gig ·/)).toBeNull();
  });
});

describe('Settings', () => {
  it('saves the theme and the Nashville key', async () => {
    renderApp('/settings');
    const dark = await screen.findByText('Dark');
    await act(async () => {
      fireEvent.press(dark);
    });
    await act(async () => {
      fireEvent.press(screen.getByText('Transposed key'));
    });
    expect(screen.getByRole('radio', { name: 'Dark' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(await readStored(SETTINGS_STORAGE_KEY)).toMatchObject({ theme: 'dark', nashvilleKeyMode: 'transposed' });
  });

  it('shows the Free plan with a way to upgrade', async () => {
    const app = renderApp('/settings');
    expect(await screen.findByText('ChordGlance Free')).toBeTruthy();
    fireEvent.press(screen.getByText('Upgrade to Pro'));
    await waitFor(() => expect(app.getPathname()).toBe('/upgrade'));
  });

  it('closes the erase warning from outside the sheet without erasing', async () => {
    renderApp('/settings');
    fireEvent.press(await screen.findByText('Erase all data…'));
    expect(await screen.findByText('Erase everything?')).toBeTruthy();
    // Tapping outside the sheet is the same as Cancel. The backdrop is hidden from screen readers by the modal sheet.
    fireEvent.press(screen.getAllByLabelText('Close', { includeHiddenElements: true }).slice(-1)[0]);
    await waitFor(() => expect(screen.queryByText('Erase everything?')).toBeNull());
    expect(songService.getSongs()).toHaveLength(bundledSongs.length);
  });
});

describe('Setlists on Free', () => {
  const gig = {
    [SETLISTS_STORAGE_KEY]: {
      version: 1,
      setlists: [{ id: 'gig', name: 'Gig', songIds: [1, 2], createdAt: '2026-01-01', updatedAt: '2026-01-01' }],
    },
  };

  it('keeps setlists made with Pro playable, without editing them', async () => {
    await resetAppData(gig);
    const app = renderApp('/setlists/gig');
    expect(await screen.findByText('House of the Rising Sun')).toBeTruthy();
    expect(screen.queryByLabelText('Move up')).toBeNull();
    expect(screen.queryByLabelText('Remove House of the Rising Sun from the setlist')).toBeNull();

    fireEvent.press(screen.getByText('Play'));
    await waitFor(() => expect(app.getPathname()).toBe('/songs/1'));
    expect(await screen.findByText('Gig · 1/2')).toBeTruthy();
  });

  it('asks to upgrade before adding songs', async () => {
    await resetAppData(gig);
    renderApp('/setlists/gig');
    fireEvent.press(await screen.findByText('Add songs'));
    expect(await screen.findByText('Setlists are part of Pro')).toBeTruthy();
    expect(screen.queryByLabelText('Add House of the Rising Sun')).toBeNull();
  });

  it('asks to upgrade before renaming, but still allows deleting', async () => {
    await resetAppData(gig);
    renderApp('/setlists');
    fireEvent.press(await screen.findByLabelText('Rename Gig'));
    expect(await screen.findByText('Setlists are part of Pro')).toBeTruthy();
    fireEvent.press(screen.getByText('Not now'));
    await waitFor(() => expect(screen.queryByText('Setlists are part of Pro')).toBeNull());

    fireEvent.press(screen.getByLabelText('Delete Gig'));
    const confirmDelete = (await screen.findAllByText('Delete')).slice(-1)[0];
    await act(async () => {
      fireEvent.press(confirmDelete);
    });
    expect(await readStored(SETLISTS_STORAGE_KEY)).toMatchObject({ setlists: [] });
  });

  it('shows the Pro banner, which explains the upgrade', async () => {
    renderApp('/setlists');
    fireEvent.press(await screen.findByText('Setlists are a Pro feature. Tap to learn more.'));
    expect(await screen.findByText('Setlists are part of Pro')).toBeTruthy();
  });
});
