import { createStore, Store } from '../state/createStore';
import { Features, PremiumService } from './premium';
import { createJsonWriter, isRecord, KeyValueStorage, readJson } from './storage';

export const SETLISTS_STORAGE_KEY = 'chordglance.setlists';
export const SETLISTS_VERSION = 1;

export interface Setlist {
  id: string;
  name: string;
  /** Song IDs in playing order. A song can be in any number of setlists. */
  songIds: number[];
  createdAt: string;
  updatedAt: string;
}

export interface SetlistState {
  loaded: boolean;
  setlists: Setlist[];
}

export function migrateSetlists(stored: unknown): Setlist[] {
  if (!isRecord(stored) || !Array.isArray(stored.setlists)) {
    return [];
  }
  const now = new Date().toISOString();
  return stored.setlists.filter(isRecord).flatMap((item): Setlist[] => {
    if (typeof item.id !== 'string' || typeof item.name !== 'string') {
      return [];
    }
    return [{
      id: item.id,
      name: item.name,
      songIds: Array.isArray(item.songIds) ? item.songIds.filter((id): id is number => typeof id === 'number') : [],
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : now,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : now,
    }];
  });
}

let idCounter = 0;
function newSetlistId(): string {
  idCounter += 1;
  return `setlist-${Date.now().toString(36)}-${idCounter}`;
}

/**
 * Setlists are Pro. Existing setlists stay stored (and can be deleted) if Pro lapses,
 * but creating or changing them requires the SETLISTS feature.
 */
export class SetlistService {
  readonly store: Store<SetlistState> = createStore<SetlistState>({ loaded: false, setlists: [] });
  private canPersist = true;
  private readonly write: (value: unknown) => Promise<void>;

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly premium: PremiumService,
  ) {
    this.write = createJsonWriter(storage, SETLISTS_STORAGE_KEY);
  }

  async load(): Promise<void> {
    const result = await readJson(this.storage, SETLISTS_STORAGE_KEY);
    this.canPersist = result.status !== 'error';
    this.store.setState({ loaded: true, setlists: migrateSetlists(result.status === 'ok' ? result.value : undefined) });
  }

  /** Delete every setlist. Allowed without Pro, like deleting one. */
  async reset(): Promise<void> {
    this.canPersist = true;
    await this.save([]);
  }

  getSetlists(): Setlist[] {
    return this.store.getState().setlists;
  }

  getSetlist(id: string): Setlist | undefined {
    return this.getSetlists().find((setlist) => setlist.id === id);
  }

  async createSetlist(name: string): Promise<Setlist> {
    this.premium.requireFeature(Features.SETLISTS);
    const now = new Date().toISOString();
    const setlist: Setlist = { id: newSetlistId(), name: cleanName(name), songIds: [], createdAt: now, updatedAt: now };
    await this.save([...this.getSetlists(), setlist]);
    return setlist;
  }

  async renameSetlist(id: string, name: string): Promise<void> {
    this.premium.requireFeature(Features.SETLISTS);
    await this.change(id, (setlist) => ({ ...setlist, name: cleanName(name) }));
  }

  /** Deletes only the setlist; its songs stay in the library. */
  async deleteSetlist(id: string): Promise<void> {
    await this.save(this.getSetlists().filter((setlist) => setlist.id !== id));
  }

  async addSong(id: string, songId: number): Promise<void> {
    this.premium.requireFeature(Features.SETLISTS);
    await this.change(id, (setlist) =>
      setlist.songIds.includes(songId) ? setlist : { ...setlist, songIds: [...setlist.songIds, songId] },
    );
  }

  async removeSongAt(id: string, index: number): Promise<void> {
    this.premium.requireFeature(Features.SETLISTS);
    await this.change(id, (setlist) => ({ ...setlist, songIds: setlist.songIds.filter((_, i) => i !== index) }));
  }

  async moveSong(id: string, from: number, to: number): Promise<void> {
    this.premium.requireFeature(Features.SETLISTS);
    await this.change(id, (setlist) => {
      if (from < 0 || from >= setlist.songIds.length || to < 0 || to >= setlist.songIds.length) {
        return setlist;
      }
      const songIds = [...setlist.songIds];
      const [moved] = songIds.splice(from, 1);
      songIds.splice(to, 0, moved);
      return { ...setlist, songIds };
    });
  }

  /** Called when a song is deleted from the library. Not gated: it only cleans up. */
  async removeSongEverywhere(songId: number): Promise<void> {
    if (!this.getSetlists().some((setlist) => setlist.songIds.includes(songId))) {
      return;
    }
    await this.save(
      this.getSetlists().map((setlist) =>
        setlist.songIds.includes(songId)
          ? { ...setlist, songIds: setlist.songIds.filter((item) => item !== songId), updatedAt: new Date().toISOString() }
          : setlist,
      ),
    );
  }

  private async change(id: string, update: (setlist: Setlist) => Setlist) {
    const setlist = this.getSetlist(id);
    if (!setlist) {
      throw new Error(`Setlist ${id} not found.`);
    }
    const updated = update(setlist);
    if (updated === setlist) {
      return;
    }
    await this.save(
      this.getSetlists().map((item) => (item.id === id ? { ...updated, updatedAt: new Date().toISOString() } : item)),
    );
  }

  private async save(setlists: Setlist[]) {
    this.store.setState({ ...this.store.getState(), setlists });
    if (this.canPersist) {
      await this.write({ version: SETLISTS_VERSION, setlists });
    }
  }
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Setlist name is empty.');
  }
  return trimmed;
}
