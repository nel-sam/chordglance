import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { Song } from '../../models/chords';
import { SongSections } from '../../models/enums';
import { MemoryStorage } from '../../test-utils/memoryStorage';
import { FAVORITES_STORAGE_KEY, FavoritesService } from '../favoritesService';
import { DevFlagEntitlementSource, PremiumService } from '../premium';
import { SETLISTS_STORAGE_KEY, SetlistService } from '../setlistService';
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, SettingsService } from '../settingsService';
import { LIBRARY_STORAGE_KEY, SongService } from '../songService';

const bundled: Song[] = [
  {
    id: 1,
    name: 'Bundled',
    artist: 'Band',
    sourceType: 'bundled',
    sections: [{ id: 'b-verse', label: [SongSections.Verse], chords: [{ root: 'G' }] }],
  },
];

const premium = () => new PremiumService(new DevFlagEntitlementSource(true, true));

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('SongService.reset', () => {
  it('drops custom songs, edits and custom section types, keeping only the bundled songs', async () => {
    const storage = new MemoryStorage();
    const service = new SongService(storage, premium(), bundled);
    await service.load();
    await service.createSong({ name: 'Mine', artist: 'Me', sections: [{ id: 'v', label: [0], chords: [{ root: 'C' }] }] });
    await service.updateSong(1, { ...bundled[0], name: 'Renamed' });
    await service.addCustomSectionType('Tag');

    await service.reset();

    expect(service.getSongs()).toEqual(bundled);
    expect(service.getCustomSectionTypes()).toEqual([]);
    const stored = storage.json(LIBRARY_STORAGE_KEY) as { songs: Song[]; knownBundledIds: number[]; customSectionTypes: string[] };
    expect(stored.songs).toEqual(bundled);
    expect(stored.knownBundledIds).toEqual([1]);
    expect(stored.customSectionTypes).toEqual([]);
  });

  it('brings back a bundled song the player had deleted', async () => {
    const storage = new MemoryStorage();
    const service = new SongService(storage, premium(), bundled);
    await service.load();
    await service.deleteSong(1);
    expect(service.getSongs()).toEqual([]);

    await service.reset();

    expect(service.getSongs().map((song) => song.id)).toEqual([1]);
  });

  it('saves even when the earlier read failed', async () => {
    const storage = new MemoryStorage({ [LIBRARY_STORAGE_KEY]: { version: 1, songs: [] } });
    storage.failReads = true;
    const service = new SongService(storage, premium(), bundled);
    await service.load();
    storage.failReads = false;

    await service.reset();

    expect((storage.json(LIBRARY_STORAGE_KEY) as { songs: Song[] }).songs).toEqual(bundled);
  });

  it('is not overwritten by a save that was still queued', async () => {
    const storage = new MemoryStorage();
    const service = new SongService(storage, premium(), bundled);
    await service.load();
    const pending = service.createSong({ name: 'Late', artist: 'Me', sections: [{ id: 'v', label: [0], chords: [{ root: 'C' }] }] });

    await Promise.all([pending, service.reset()]);

    expect((storage.json(LIBRARY_STORAGE_KEY) as { songs: Song[] }).songs).toEqual(bundled);
  });
});

describe('SettingsService.reset', () => {
  it('restores the defaults and drops unknown stored fields', async () => {
    const storage = new MemoryStorage({
      [SETTINGS_STORAGE_KEY]: { ...DEFAULT_SETTINGS, theme: 'dark', defaultVisualization: 'jazz', futureFlag: true },
    });
    const service = new SettingsService(storage);
    await service.load();
    expect(service.get().theme).toBe('dark');

    await service.reset();

    expect(service.get()).toEqual(DEFAULT_SETTINGS);
    expect(storage.json(SETTINGS_STORAGE_KEY)).toEqual(DEFAULT_SETTINGS);
  });
});

describe('SetlistService.reset', () => {
  it('deletes every setlist, even without Pro', async () => {
    const storage = new MemoryStorage({
      [SETLISTS_STORAGE_KEY]: {
        version: 1,
        setlists: [{ id: 'a', name: 'Gig', songIds: [1], createdAt: '2026-01-01', updatedAt: '2026-01-01' }],
      },
    });
    const service = new SetlistService(storage, new PremiumService(new DevFlagEntitlementSource(false, true)));
    await service.load();
    expect(service.getSetlists()).toHaveLength(1);

    await service.reset();

    expect(service.getSetlists()).toEqual([]);
    expect(storage.json(SETLISTS_STORAGE_KEY)).toMatchObject({ setlists: [] });
  });
});

describe('FavoritesService.reset', () => {
  it('clears every favorite', async () => {
    const storage = new MemoryStorage({ [FAVORITES_STORAGE_KEY]: { version: 1, songIds: [1, 2] } });
    const service = new FavoritesService(storage);
    await service.load();

    await service.reset();

    expect(service.isFavorite(1)).toBe(false);
    expect(storage.json(FAVORITES_STORAGE_KEY)).toMatchObject({ songIds: [] });
  });
});
