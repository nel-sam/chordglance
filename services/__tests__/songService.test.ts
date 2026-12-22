import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Song } from '../../models/chords';
import { SongSections } from '../../models/enums';
import { MemoryStorage } from '../../test-utils/memoryStorage';
import { DevFlagEntitlementSource, Features, isPremiumFeatureError, PremiumService } from '../premium';
import { SetlistService } from '../setlistService';
import { LIBRARY_STORAGE_KEY, SongInput, SongService } from '../songService';

const bundled: Song[] = [
  {
    id: 1,
    name: 'Bundled',
    artist: 'Band',
    sourceType: 'bundled',
    sections: [{ id: 'b-verse', label: [SongSections.Verse], chords: [{ root: 'G' }] }],
  },
];

function songInput(name: string, extra: Partial<SongInput> = {}): SongInput {
  return {
    name,
    artist: 'Me',
    sections: [{ id: `${name}-verse`, label: [SongSections.Verse], chords: [{ root: 'C' }, { root: 'G' }] }],
    ...extra,
  };
}

function createServices(pro: boolean, storage = new MemoryStorage()) {
  const premium = new PremiumService(new DevFlagEntitlementSource(pro, true));
  const songs = new SongService(storage, premium, bundled);
  const setlists = new SetlistService(storage, premium);
  songs.onSongDeleted((id) => setlists.removeSongEverywhere(id));
  return { storage, premium, songs, setlists };
}

async function expectPremiumError(promise: Promise<unknown>, featureId: string) {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(isPremiumFeatureError(caught)).toBe(true);
  expect((caught as { featureId: string }).featureId).toBe(featureId);
}

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('SongService, Free tier', () => {
  it('lets a Free user create five custom songs and blocks the sixth', async () => {
    const { songs } = createServices(false);
    await songs.load();

    for (let i = 1; i <= 5; i += 1) {
      await songs.createSong(songInput(`Song ${i}`));
    }
    expect(songs.countCustomSongs()).toBe(5);
    expect(songs.canCreateSong()).toBe(false);

    await expectPremiumError(songs.createSong(songInput('Song 6')), Features.UNLIMITED_CUSTOM_SONGS);
    expect(songs.getSongs().filter((song) => song.sourceType === 'custom')).toHaveLength(5);
  });

  it('does not count bundled songs against the limit', async () => {
    const { songs } = createServices(false);
    await songs.load();
    expect(songs.getSongs()).toHaveLength(1);
    expect(songs.countCustomSongs()).toBe(0);
  });

  it('allows editing at the limit, including bundled songs', async () => {
    const { songs } = createServices(false);
    await songs.load();
    const created: Song[] = [];
    for (let i = 1; i <= 5; i += 1) {
      created.push(await songs.createSong(songInput(`Song ${i}`)));
    }

    const edited = await songs.updateSong(created[0].id, songInput('Renamed'));
    expect(edited.id).toBe(created[0].id);
    expect(edited.sourceType).toBe('custom');
    expect(songs.countCustomSongs()).toBe(5);

    const bundledEdit = await songs.updateSong(1, songInput('Bundled, edited'));
    expect(bundledEdit.sourceType).toBe('bundled');
  });

  it('allows a new song again after deleting one', async () => {
    const { songs } = createServices(false);
    await songs.load();
    const created: Song[] = [];
    for (let i = 1; i <= 5; i += 1) {
      created.push(await songs.createSong(songInput(`Song ${i}`)));
    }
    await songs.deleteSong(created[2].id);
    await expect(songs.createSong(songInput('Replacement'))).resolves.toMatchObject({ name: 'Replacement' });
  });

  it('refuses new custom section types for Free users', async () => {
    const { songs } = createServices(false);
    await songs.load();
    await expectPremiumError(songs.addCustomSectionType('Breakdown'), Features.CUSTOM_SECTIONS);

    const withCustom = songInput('Custom', {
      sections: [{ id: 'x', label: [], customName: 'Breakdown', chords: [{ root: 'C' }] }],
    });
    await expectPremiumError(songs.createSong(withCustom), Features.CUSTOM_SECTIONS);
  });

  it('keeps existing custom sections editable after Pro lapses', async () => {
    const storage = new MemoryStorage();
    const pro = createServices(true, storage);
    await pro.songs.load();
    const song = await pro.songs.createSong(
      songInput('Custom', { sections: [{ id: 'x', label: [], customName: 'Breakdown', chords: [{ root: 'C' }] }] }),
    );

    const free = createServices(false, storage);
    await free.songs.load();
    // Same custom section, different chords: allowed.
    await expect(
      free.songs.updateSong(song.id, songInput('Custom', {
        sections: [{ id: 'x', label: [], customName: 'Breakdown', chords: [{ root: 'D' }] }],
      })),
    ).resolves.toBeDefined();
    // A new custom name: not allowed.
    await expectPremiumError(
      free.songs.updateSong(song.id, songInput('Custom', {
        sections: [{ id: 'x', label: [], customName: 'Interlude 2', chords: [{ root: 'D' }] }],
      })),
      Features.CUSTOM_SECTIONS,
    );
  });
});

describe('SongService, Pro tier', () => {
  it('has no song limit', async () => {
    const { songs } = createServices(true);
    await songs.load();
    for (let i = 1; i <= 8; i += 1) {
      await songs.createSong(songInput(`Song ${i}`));
    }
    expect(songs.countCustomSongs()).toBe(8);
  });

  it('keeps every song when Pro lapses', async () => {
    const storage = new MemoryStorage();
    const pro = createServices(true, storage);
    await pro.songs.load();
    for (let i = 1; i <= 7; i += 1) {
      await pro.songs.createSong(songInput(`Song ${i}`));
    }

    const free = createServices(false, storage);
    await free.songs.load();
    expect(free.songs.countCustomSongs()).toBe(7);
    expect(free.songs.canCreateSong()).toBe(false);
  });

  it('creates custom section types once, ignoring case', async () => {
    const { songs } = createServices(true);
    await songs.load();
    await songs.addCustomSectionType(' Breakdown ');
    await songs.addCustomSectionType('breakdown');
    expect(songs.getCustomSectionTypes()).toEqual(['Breakdown']);
  });
});

describe('SongService persistence', () => {
  it('saves songs and reloads them with the same IDs', async () => {
    const storage = new MemoryStorage();
    const first = createServices(false, storage);
    await first.songs.load();
    const created = await first.songs.createSong(songInput('Kept', {
      originalKey: { root: 'D', mode: 'major' },
      timeSignature: { beats: 3, unit: 4 },
      tempo: 90,
    }));
    expect(created.id).toBeGreaterThanOrEqual(1000);

    const second = createServices(false, storage);
    await second.songs.load();
    expect(second.songs.getSong(created.id)).toEqual(created);
    expect(storage.json(LIBRARY_STORAGE_KEY)).toMatchObject({ version: 1, knownBundledIds: [1] });
  });

  it('removes a deleted song from setlists but keeps the setlist', async () => {
    const { songs, setlists } = createServices(true);
    await songs.load();
    await setlists.load();
    const song = await songs.createSong(songInput('In a set'));
    const setlist = await setlists.createSetlist('Gig');
    await setlists.addSong(setlist.id, song.id);
    await setlists.addSong(setlist.id, 1);

    await songs.deleteSong(song.id);
    await Promise.resolve();
    expect(setlists.getSetlist(setlist.id)!.songIds).toEqual([1]);
  });

  it('does not overwrite saved songs when storage cannot be read', async () => {
    const saved = { version: 1, songs: [{ id: 1000, name: 'Precious', artist: 'Me', sections: [] }], knownBundledIds: [1] };
    const storage = new MemoryStorage({ [LIBRARY_STORAGE_KEY]: saved });
    storage.failReads = true;
    const { songs } = createServices(false, storage);
    await songs.load();
    await songs.createSong(songInput('Session only'));
    expect(storage.json(LIBRARY_STORAGE_KEY)).toEqual(saved);
  });

  it('rejects edits to songs that do not exist', async () => {
    const { songs } = createServices(false);
    await songs.load();
    await expect(songs.updateSong(424242, songInput('Ghost'))).rejects.toThrow('not found');
  });
});
