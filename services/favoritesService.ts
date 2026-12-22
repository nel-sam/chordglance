import { createStore, Store } from '../state/createStore';
import { createJsonWriter, isRecord, KeyValueStorage, readJson } from './storage';

/**
 * Favourite songs are kept under their own key, so the song library's format never changes.
 * Old installs have no favourites saved, which reads as "no favourites".
 */
export const FAVORITES_STORAGE_KEY = 'chordglance.favorites';
export const FAVORITES_VERSION = 1;

export interface FavoritesState {
  songIds: number[];
}

export function migrateFavorites(stored: unknown): FavoritesState {
  if (!isRecord(stored) || !Array.isArray(stored.songIds)) {
    return { songIds: [] };
  }
  const ids = stored.songIds.filter((id): id is number => typeof id === 'number' && Number.isFinite(id));
  return { songIds: [...new Set(ids)] };
}

export class FavoritesService {
  readonly store: Store<FavoritesState> = createStore<FavoritesState>({ songIds: [] });
  private canPersist = true;
  private readonly write: (value: unknown) => Promise<void>;

  constructor(private readonly storage: KeyValueStorage) {
    this.write = createJsonWriter(storage, FAVORITES_STORAGE_KEY);
  }

  async load(): Promise<void> {
    const result = await readJson(this.storage, FAVORITES_STORAGE_KEY);
    // If storage could not be read, do not overwrite what may still be there.
    this.canPersist = result.status !== 'error';
    this.store.setState(migrateFavorites(result.status === 'ok' ? result.value : undefined));
  }

  async reset(): Promise<void> {
    this.canPersist = true;
    this.store.setState({ songIds: [] });
    await this.persist();
  }

  isFavorite(songId: number): boolean {
    return this.store.getState().songIds.includes(songId);
  }

  async setFavorite(songId: number, favorite: boolean): Promise<void> {
    const current = this.store.getState().songIds;
    if (current.includes(songId) === favorite) {
      return;
    }
    const songIds = favorite ? [...current, songId] : current.filter((id) => id !== songId);
    this.store.setState({ songIds });
    await this.persist();
  }

  toggle(songId: number): Promise<void> {
    return this.setFavorite(songId, !this.isFavorite(songId));
  }

  private async persist() {
    if (this.canPersist) {
      await this.write({ version: FAVORITES_VERSION, songIds: this.store.getState().songIds });
    }
  }
}
