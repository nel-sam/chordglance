import { FIRST_CUSTOM_SONG_ID, Song } from '../models/chords';
import { createStore, Store } from '../state/createStore';
import { cloneSong, LIBRARY_VERSION, migrateLibrary, sanitizeSong } from './songMigrations';
import { Features, FREE_CUSTOM_SONG_LIMIT, PremiumService } from './premium';
import { createJsonWriter, KeyValueStorage, readJson } from './storage';

export const LIBRARY_STORAGE_KEY = 'chordglance.library';

/** Everything about a song the user can edit. */
export type SongInput = Omit<Song, 'id' | 'sourceType'>;

export interface LibraryState {
  loaded: boolean;
  songs: Song[];
  customSectionTypes: string[];
}

export class SongService {
  readonly store: Store<LibraryState> = createStore<LibraryState>({
    loaded: false,
    songs: [],
    customSectionTypes: [],
  });
  private knownBundledIds: number[] = [];
  private canPersist = true;
  private readonly write: (value: unknown) => Promise<void>;
  private readonly deleteListeners = new Set<(songId: number) => void>();

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly premium: PremiumService,
    private readonly bundledSongs: readonly Song[],
  ) {
    this.write = createJsonWriter(storage, LIBRARY_STORAGE_KEY);
  }

  async load(): Promise<void> {
    const result = await readJson(this.storage, LIBRARY_STORAGE_KEY);
    // If storage could not be read, keep the user's saved songs safe by not writing over them.
    this.canPersist = result.status !== 'error';
    const library = migrateLibrary(result.status === 'ok' ? result.value : undefined, this.bundledSongs);
    this.knownBundledIds = library.knownBundledIds;
    this.store.setState({ loaded: true, songs: library.songs, customSectionTypes: library.customSectionTypes });
    await this.persist();
  }

  /** Erase every edit and custom song, leaving only the songs that come with the app. */
  async reset(): Promise<void> {
    const library = migrateLibrary(undefined, this.bundledSongs);
    this.knownBundledIds = library.knownBundledIds;
    // An explicit reset should be saved even if the earlier read failed.
    this.canPersist = true;
    this.store.setState({ loaded: true, songs: library.songs, customSectionTypes: library.customSectionTypes });
    await this.persist();
  }

  getSongs(): Song[] {
    return this.store.getState().songs;
  }

  getSong(id: number): Song | undefined {
    return this.getSongs().find((song) => song.id === id);
  }

  countCustomSongs(): number {
    return this.getSongs().filter((song) => song.sourceType === 'custom').length;
  }

  /** Whether one more custom song may be created. Bundled songs never count. */
  canCreateSong(): boolean {
    return (
      this.premium.hasFeature(Features.UNLIMITED_CUSTOM_SONGS) ||
      this.countCustomSongs() < FREE_CUSTOM_SONG_LIMIT
    );
  }

  /** Every way of adding a song goes through here, so the Free limit cannot be bypassed. */
  async createSong(input: SongInput): Promise<Song> {
    if (!this.canCreateSong()) {
      this.premium.requireFeature(Features.UNLIMITED_CUSTOM_SONGS);
    }
    this.checkCustomSections(input, undefined);

    const songs = this.getSongs();
    const id = Math.max(FIRST_CUSTOM_SONG_ID - 1, ...songs.map((song) => song.id)) + 1;
    const song = this.normalize({ ...cloneSong(input as Song), id, sourceType: 'custom' });
    this.setSongs([...songs, song]);
    await this.persist();
    return song;
  }

  /** Editing never counts as creating, so it works at any song count. */
  async updateSong(id: number, input: SongInput): Promise<Song> {
    const existing = this.getSong(id);
    if (!existing) {
      throw new Error(`Song ${id} not found.`);
    }
    this.checkCustomSections(input, existing);

    const song = this.normalize({ ...cloneSong(input as Song), id, sourceType: existing.sourceType });
    this.setSongs(this.getSongs().map((item) => (item.id === id ? song : item)));
    await this.persist();
    return song;
  }

  async deleteSong(id: number): Promise<void> {
    this.setSongs(this.getSongs().filter((song) => song.id !== id));
    await this.persist();
    this.deleteListeners.forEach((listener) => listener(id));
  }

  onSongDeleted(listener: (songId: number) => void): () => void {
    this.deleteListeners.add(listener);
    return () => this.deleteListeners.delete(listener);
  }

  getCustomSectionTypes(): string[] {
    return this.store.getState().customSectionTypes;
  }

  async addCustomSectionType(name: string): Promise<string> {
    this.premium.requireFeature(Features.CUSTOM_SECTIONS);
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Section type name is empty.');
    }
    const existing = this.getCustomSectionTypes().find((type) => type.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      return existing;
    }
    this.store.setState({
      ...this.store.getState(),
      customSectionTypes: [...this.getCustomSectionTypes(), trimmed],
    });
    await this.persist();
    return trimmed;
  }

  /**
   * Free users may keep custom section names a song already has (so nothing breaks if
   * Pro lapses) but cannot add new ones.
   */
  private checkCustomSections(input: SongInput, existing: Song | undefined) {
    const previousNames = new Set(existing?.sections.map((section) => section.customName).filter(Boolean));
    const addsCustomName = input.sections.some(
      (section) => section.customName?.trim() && !previousNames.has(section.customName.trim()),
    );
    if (addsCustomName) {
      this.premium.requireFeature(Features.CUSTOM_SECTIONS);
    }
  }

  private normalize(song: Song): Song {
    const normalized = sanitizeSong(song, new Set(this.bundledSongs.map((item) => item.id)));
    if (!normalized) {
      throw new Error('Invalid song.');
    }
    return normalized;
  }

  private setSongs(songs: Song[]) {
    this.store.setState({ ...this.store.getState(), songs });
  }

  private async persist() {
    if (!this.canPersist) {
      return;
    }
    const { songs, customSectionTypes } = this.store.getState();
    await this.write({ version: LIBRARY_VERSION, songs, knownBundledIds: this.knownBundledIds, customSectionTypes });
  }
}
