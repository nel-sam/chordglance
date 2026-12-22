import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { MemoryStorage } from '../../test-utils/memoryStorage';
import { FAVORITES_STORAGE_KEY, FavoritesService, migrateFavorites } from '../favoritesService';

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('migrateFavorites', () => {
  it('reads nothing stored as no favourites', () => {
    expect(migrateFavorites(undefined)).toEqual({ songIds: [] });
    expect(migrateFavorites('nonsense')).toEqual({ songIds: [] });
  });

  it('keeps valid IDs once each', () => {
    expect(migrateFavorites({ version: 1, songIds: [1, 'x', 1, 1002, null] })).toEqual({ songIds: [1, 1002] });
  });
});

describe('FavoritesService', () => {
  it('toggles a favourite and saves it under its own key', async () => {
    const storage = new MemoryStorage();
    const service = new FavoritesService(storage);
    await service.load();
    expect(service.isFavorite(3)).toBe(false);

    await service.toggle(3);
    expect(service.isFavorite(3)).toBe(true);
    expect(JSON.parse((await storage.getItem(FAVORITES_STORAGE_KEY))!)).toEqual({ version: 1, songIds: [3] });

    await service.toggle(3);
    expect(service.isFavorite(3)).toBe(false);
  });

  it('loads saved favourites', async () => {
    const storage = new MemoryStorage();
    await storage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify({ version: 1, songIds: [2] }));
    const service = new FavoritesService(storage);
    await service.load();
    expect(service.isFavorite(2)).toBe(true);
  });

  it('does not write over storage it could not read', async () => {
    const storage = new MemoryStorage();
    await storage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify({ version: 1, songIds: [2] }));
    const getItem = jest.spyOn(storage, 'getItem').mockRejectedValueOnce(new Error('disk'));
    const service = new FavoritesService(storage);
    await service.load();
    await service.toggle(5);
    getItem.mockRestore();
    expect(JSON.parse((await storage.getItem(FAVORITES_STORAGE_KEY))!)).toEqual({ version: 1, songIds: [2] });
  });
});
