import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { bundledSongs } from '../../state/data';
import { songService } from '../../services';
import { FAVORITES_STORAGE_KEY } from '../../services/favoritesService';
import { SETLISTS_STORAGE_KEY } from '../../services/setlistService';
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY } from '../../services/settingsService';
import { LIBRARY_STORAGE_KEY } from '../../services/songService';
import { customSongs, readStored, renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: false }));

function songServiceName(id: number) {
  return songService.getSong(id)?.name;
}

beforeEach(async () => {
  await resetAppData();
});

describe('Free tier, song list', () => {
  it('shows the bundled songs and the Free song count', async () => {
    renderApp('/');
    expect(await screen.findByText('Polly')).toBeTruthy();
    expect(screen.getByText('Creep')).toBeTruthy();
    expect(screen.getByText('Amazing Grace')).toBeTruthy();
    expect(screen.getByText('0 of 5 free songs used')).toBeTruthy();
  });

  it('shows the upgrade message instead of a sixth song editor', async () => {
    await resetAppData({
      [LIBRARY_STORAGE_KEY]: {
        version: 1,
        songs: [...bundledSongs, ...customSongs(5)],
        knownBundledIds: bundledSongs.map((song) => song.id),
      },
    });
    const app = renderApp('/');
    expect(await screen.findByText('5 of 5 free songs used')).toBeTruthy();

    fireEvent.press(screen.getByText('Add a song'));
    expect(await screen.findByText('Your songbook is growing!')).toBeTruthy();
    expect(screen.getByText(/5-song limit for the Free version/)).toBeTruthy();
    expect(app.getPathname()).toBe('/');

    fireEvent.press(screen.getByText('Not now'));
    await waitFor(() => expect(screen.queryByText('Your songbook is growing!')).toBeNull());
  });

  it('creates a song through the editor and saves it', async () => {
    const app = renderApp('/add-songs');
    expect(await screen.findByText('Add a song')).toBeTruthy();
    fireEvent.changeText(await screen.findByLabelText('Song title'), 'Wonderwall');
    fireEvent.changeText(screen.getByLabelText('Artist'), 'Oasis');

    // Switching tabs keeps what was typed.
    fireEvent.press(screen.getByText('Sections'));
    fireEvent.press(await screen.findByLabelText('Add chord'));
    fireEvent.press(await screen.findByText('E'));
    fireEvent.press(screen.getByText('Add chord'));
    expect(await screen.findByLabelText('E, bar 1')).toBeTruthy();

    fireEvent.press(screen.getByText('Details'));
    expect(screen.getByLabelText('Song title').props.value).toBe('Wonderwall');

    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });

    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(await screen.findByText('Wonderwall')).toBeTruthy();
    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: { name: string; sourceType: string }[] };
    expect(library.songs.find((song) => song.name === 'Wonderwall')).toMatchObject({ sourceType: 'custom' });
  });

  it('marks a song as a favourite from the list, without opening it', async () => {
    const app = renderApp('/');
    const star = await screen.findByLabelText('Favorite Polly');
    expect(star.props.accessibilityState).toMatchObject({ selected: false });
    await act(async () => {
      fireEvent.press(star);
    });
    expect(app.getPathname()).toBe('/');
    expect(screen.getByLabelText('Favorite Polly').props.accessibilityState).toMatchObject({ selected: true });
    expect(await readStored(FAVORITES_STORAGE_KEY)).toEqual({ version: 1, songIds: [1] });
    // The song library itself is untouched.
    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: Record<string, unknown>[] };
    expect(library.songs.find((song) => song.id === 1)).not.toHaveProperty('favorite');
  });
});

describe('Free tier, song editor', () => {
  it('says "Edit song" for an existing song', async () => {
    renderApp('/add-songs?id=1');
    expect(await screen.findByText('Edit song')).toBeTruthy();
    expect(screen.getByLabelText('Song title').props.value).toBe('Polly');
  });

  it('takes the player to the tab with the problem when Save fails', async () => {
    renderApp('/add-songs');
    fireEvent.press(await screen.findByText('Sections'));
    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });
    expect(await screen.findByText('Add a song title.')).toBeTruthy();
    expect(screen.getByLabelText('Song title')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Song title'), 'New');
    fireEvent.changeText(screen.getByLabelText('Artist'), 'Me');
    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });
    expect(await screen.findByText('Add at least one chord to each section')).toBeTruthy();
    expect(screen.getByTestId('open-section')).toBeTruthy();
  });

  it('asks before discarding unsaved changes', async () => {
    const app = renderApp('/songs/1');
    fireEvent.press(await screen.findByLabelText('Edit song'));
    await waitFor(() => expect(app.getPathname()).toBe('/add-songs'));
    fireEvent.changeText(await screen.findByLabelText('Song title'), 'Polly (live)');
    fireEvent.press(screen.getByLabelText('Close'));
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
    fireEvent.press(screen.getByText('Cancel'));
    expect(app.getPathname()).toBe('/add-songs');

    fireEvent.press(screen.getByLabelText('Close'));
    const discard = await screen.findByText('Discard');
    await act(async () => {
      fireEvent.press(discard);
    });
    await waitFor(() => expect(app.getPathname()).toBe('/songs/1'));
    expect(songServiceName(1)).toBe('Polly');
  });

  it('splits a shared bar into its own bar and saves the same measures format', async () => {
    renderApp('/add-songs?id=4');
    fireEvent.press(await screen.findByText('Sections'));
    // The intro's last bar holds A7 and E7.
    fireEvent.press(await screen.findByLabelText('E7, bar 4'));
    fireEvent.press(screen.getByText('Split bar'));
    expect(await screen.findByLabelText('E7, bar 5')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });
    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: { id: number; sections: { measures?: number[] }[] }[] };
    expect(library.songs.find((song) => song.id === 4)!.sections[0].measures).toEqual([1, 1, 1, 1, 1]);
  });

  it('adds a chord to the selected bar with "Same bar"', async () => {
    renderApp('/add-songs?id=4');
    fireEvent.press(await screen.findByText('Sections'));
    fireEvent.press(await screen.findByLabelText('E7, bar 1'));
    fireEvent.press(screen.getByLabelText('Add chord'));
    fireEvent.press(await screen.findByText('B'));
    fireEvent.press(screen.getByText('Same bar'));
    expect(await screen.findByLabelText('B, bar 1')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText('Save'));
    });
    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: { id: number; sections: { measures?: number[] }[] }[] };
    expect(library.songs.find((song) => song.id === 4)!.sections[0].measures).toEqual([2, 1, 1, 2]);
  });
});

describe('Free tier, song screen', () => {
  it('opens songs in the compact view by default', async () => {
    renderApp('/songs/1');
    expect(await screen.findByTestId('chart-compact')).toBeTruthy();
    expect(screen.getByText('Emin')).toBeTruthy();
    expect(screen.getAllByText('Key: Em').length).toBeGreaterThan(0);
  });

  it('switches view for this session and can save it as the default', async () => {
    renderApp('/songs/1');
    fireEvent.press(await screen.findByText('Nashville'));
    expect(await screen.findByTestId('chart-nashville')).toBeTruthy();
    // Polly in E minor: Em G D C
    expect(screen.getByText('1m')).toBeTruthy();
    expect(screen.getAllByText('♭3').length).toBeGreaterThan(0);

    // Not saved until the user asks.
    expect(await readStored(SETTINGS_STORAGE_KEY)).toBeUndefined();
    await act(async () => {
      fireEvent.press(screen.getByText('Make this my default view'));
    });
    expect(await readStored(SETTINGS_STORAGE_KEY)).toMatchObject({ version: 1, defaultVisualization: 'nashville' });
    expect(screen.queryByText('Make this my default view')).toBeNull();
  });

  it('draws bars only where the song has them', async () => {
    renderApp('/songs/1');
    fireEvent.press(await screen.findByText('Jazz chart'));
    expect(await screen.findByTestId('chart-jazz')).toBeTruthy();
    expect(screen.getAllByText('Bars not specified')).toHaveLength(3);
    expect(screen.queryAllByTestId('bar')).toHaveLength(0);
  });

  it('draws measured bars, including two chords in one bar', async () => {
    renderApp('/songs/4');
    fireEvent.press(await screen.findByText('Jazz chart'));
    expect(await screen.findByTestId('chart-jazz')).toBeTruthy();
    expect(screen.getAllByTestId('bar')).toHaveLength(4 + 12 + 3);
    // No section repeats on its own here, so each ends with a double bar line.
    expect(screen.queryAllByTestId('repeat-start')).toHaveLength(0);
    expect(screen.getAllByTestId('double-bar')).toHaveLength(3);
    expect(screen.queryByText('Bars not specified')).toBeNull();
  });

  it('shows the table view with repeat information', async () => {
    renderApp('/songs/4');
    fireEvent.press(await screen.findByText('Table'));
    expect(await screen.findByTestId('chart-table')).toBeTruthy();
    expect(screen.getByText('×4')).toBeTruthy();
  });
});

describe('Free tier, settings', () => {
  it('changes the default view used when opening songs', async () => {
    renderApp('/settings');
    const table = await screen.findByText('Table');
    await act(async () => {
      fireEvent.press(table);
    });
    expect(await readStored(SETTINGS_STORAGE_KEY)).toMatchObject({ defaultVisualization: 'table' });

    act(() => router.push('/songs/2'));
    expect(await screen.findByTestId('chart-table')).toBeTruthy();
  });

  it('erases all data only after the warning is confirmed, restoring the bundled songs', async () => {
    const renamedPolly = { ...bundledSongs[0], name: 'My Polly' };
    await resetAppData({
      [LIBRARY_STORAGE_KEY]: {
        version: 1,
        songs: [renamedPolly, ...bundledSongs.slice(1), ...customSongs(2)],
        knownBundledIds: bundledSongs.map((song) => song.id),
      },
      [SETTINGS_STORAGE_KEY]: { ...DEFAULT_SETTINGS, defaultVisualization: 'table' },
      [FAVORITES_STORAGE_KEY]: { version: 1, songIds: [1, 1000] },
      [SETLISTS_STORAGE_KEY]: {
        version: 1,
        setlists: [{ id: 's1', name: 'Gig', songIds: [1], createdAt: '2026-01-01', updatedAt: '2026-01-01' }],
      },
    });
    renderApp('/settings');

    // Cancelling changes nothing.
    fireEvent.press(await screen.findByText('Erase all data…'));
    expect(await screen.findByText('Erase everything?')).toBeTruthy();
    expect(screen.getByText('This can\'t be undone.')).toBeTruthy();
    fireEvent.press(screen.getByText('Cancel'));
    await waitFor(() => expect(screen.queryByText('Erase everything?')).toBeNull());
    expect(songServiceName(1)).toBe('My Polly');

    fireEvent.press(screen.getByText('Erase all data…'));
    const confirm = await screen.findByText('I\'m sure, erase everything');
    await act(async () => {
      fireEvent.press(confirm);
    });

    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: { id: number; name: string }[] };
    expect(library.songs.map((song) => song.id)).toEqual(bundledSongs.map((song) => song.id));
    expect(songServiceName(1)).toBe(bundledSongs[0].name);
    expect(await readStored(SETTINGS_STORAGE_KEY)).toEqual(DEFAULT_SETTINGS);
    expect(await readStored(FAVORITES_STORAGE_KEY)).toMatchObject({ songIds: [] });
    expect(await readStored(SETLISTS_STORAGE_KEY)).toMatchObject({ setlists: [] });
  });

  it('shows setlists as a Pro feature', async () => {
    renderApp('/setlists');
    expect(await screen.findByText('Setlists are a Pro feature. Tap to learn more.')).toBeTruthy();
    fireEvent.press(screen.getByText('New setlist'));
    expect(await screen.findByText('Setlists are part of Pro')).toBeTruthy();
  });
});

describe('Free tier, transposition (always available)', () => {
  it('transposes by semitones, shows the original key and steps back', async () => {
    renderApp('/songs/1');
    expect(await screen.findByText('Emin')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Transpose up a semitone'));
    fireEvent.press(screen.getByLabelText('Transpose up a semitone'));
    expect(await screen.findByText('F♯min')).toBeTruthy();
    expect(screen.getByText('Key: F♯m')).toBeTruthy();
    expect(screen.getByText(/Original: Em/)).toBeTruthy();

    expect(screen.queryByText('Reset')).toBeNull();

    fireEvent.press(screen.getByLabelText('Transpose down a semitone'));
    fireEvent.press(screen.getByLabelText('Transpose down a semitone'));
    expect(await screen.findByText('Emin')).toBeTruthy();
    expect(screen.queryByText('F♯min')).toBeNull();
  });

  it('jumps straight to a chosen key', async () => {
    renderApp('/songs/2');
    fireEvent.press(await screen.findByLabelText('Choose key'));
    fireEvent.press(await screen.findByText('B♭'));
    // Creep in G: G B C Cm, moved to B♭: B♭ D E♭ E♭m
    expect(await screen.findByText('E♭min')).toBeTruthy();
    expect(screen.getAllByText('B♭').length).toBeGreaterThan(0);
  });

  it('keeps Nashville numbers the same after transposing', async () => {
    renderApp('/songs/2');
    fireEvent.press(await screen.findByText('Nashville'));
    expect(await screen.findByText('4m')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Transpose down a semitone'));
    expect(await screen.findByText('4m')).toBeTruthy();
    expect(screen.getByText('Original key G · 1 = G')).toBeTruthy();
  });

  it('never changes the saved song', async () => {
    renderApp('/songs/1');
    fireEvent.press(await screen.findByLabelText('Transpose up a semitone'));
    await screen.findByText('Fmin');
    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: { id: number; sections: { chords: { root: string }[] }[] }[] };
    expect(library.songs.find((song) => song.id === 1)!.sections[0].chords[0].root).toBe('E');
  });
});
