import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { bundledSongs } from '../../state/data';
import { SETTINGS_STORAGE_KEY } from '../../services/settingsService';
import { LIBRARY_STORAGE_KEY } from '../../services/songService';
import { customSongs, readStored, renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: false }));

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

    fireEvent.press(screen.getByText('Add'));
    expect(await screen.findByText('Your songbook is growing!')).toBeTruthy();
    expect(screen.getByText(/5-song limit for the Free version/)).toBeTruthy();
    expect(app.getPathname()).toBe('/');

    fireEvent.press(screen.getByText('Not now'));
    await waitFor(() => expect(screen.queryByText('Your songbook is growing!')).toBeNull());
  });

  it('creates a song through the editor and saves it', async () => {
    const app = renderApp('/add-songs');
    fireEvent.changeText(await screen.findByLabelText('Song title'), 'Wonderwall');
    fireEvent.changeText(screen.getByLabelText('Artist'), 'Oasis');

    fireEvent.press(screen.getAllByText('Add chord')[0]);
    // "E" appears as the song key, the chord root and the chord's bass note, in that order.
    const eButtons = await screen.findAllByText('E');
    expect(eButtons).toHaveLength(3);
    fireEvent.press(eButtons[1]);
    const addButtons = screen.getAllByText('Add chord');
    fireEvent.press(addButtons[addButtons.length - 1]);

    expect(await screen.findByLabelText('Edit E')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText('Save song'));
    });

    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(await screen.findByText('Wonderwall')).toBeTruthy();
    const library = (await readStored(LIBRARY_STORAGE_KEY)) as { songs: { name: string; sourceType: string }[] };
    expect(library.songs.find((song) => song.name === 'Wonderwall')).toMatchObject({ sourceType: 'custom' });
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
    expect(screen.getByText('4/4')).toBeTruthy();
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
