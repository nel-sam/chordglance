import { describe, expect, it } from '@jest/globals';
import { MemoryStorage } from '../../test-utils/memoryStorage';
import { DevFlagEntitlementSource, Features, isPremiumFeatureError, PremiumService } from '../premium';
import { migrateSetlists, SETLISTS_STORAGE_KEY, SetlistService } from '../setlistService';

function createService(pro: boolean, storage = new MemoryStorage()) {
  return new SetlistService(storage, new PremiumService(new DevFlagEntitlementSource(pro, true)));
}

describe('SetlistService, Pro', () => {
  it('creates, renames, fills, reorders and deletes setlists', async () => {
    const storage = new MemoryStorage();
    const service = createService(true, storage);
    await service.load();

    const setlist = await service.createSetlist('  Friday gig ');
    expect(setlist.name).toBe('Friday gig');

    await service.renameSetlist(setlist.id, 'Saturday gig');
    await service.addSong(setlist.id, 1);
    await service.addSong(setlist.id, 2);
    await service.addSong(setlist.id, 3);
    await service.addSong(setlist.id, 2); // already there
    expect(service.getSetlist(setlist.id)!.songIds).toEqual([1, 2, 3]);

    await service.moveSong(setlist.id, 2, 0);
    expect(service.getSetlist(setlist.id)!.songIds).toEqual([3, 1, 2]);
    await service.moveSong(setlist.id, 0, 9); // out of range: ignored
    expect(service.getSetlist(setlist.id)!.songIds).toEqual([3, 1, 2]);

    await service.removeSongAt(setlist.id, 1);
    expect(service.getSetlist(setlist.id)!).toMatchObject({ name: 'Saturday gig', songIds: [3, 2] });

    const reloaded = createService(true, storage);
    await reloaded.load();
    expect(reloaded.getSetlist(setlist.id)).toEqual(service.getSetlist(setlist.id));

    await service.deleteSetlist(setlist.id);
    expect(service.getSetlists()).toEqual([]);
    expect(storage.json(SETLISTS_STORAGE_KEY)).toEqual({ version: 1, setlists: [] });
  });

  it('lets one song appear in several setlists', async () => {
    const service = createService(true);
    await service.load();
    const a = await service.createSetlist('A');
    const b = await service.createSetlist('B');
    await service.addSong(a.id, 7);
    await service.addSong(b.id, 7);
    await service.removeSongEverywhere(7);
    expect(service.getSetlist(a.id)!.songIds).toEqual([]);
    expect(service.getSetlist(b.id)!.songIds).toEqual([]);
  });

  it('rejects empty names', async () => {
    const service = createService(true);
    await service.load();
    await expect(service.createSetlist('   ')).rejects.toThrow('empty');
  });
});

describe('SetlistService, Free', () => {
  it('refuses to create or change setlists', async () => {
    const service = createService(false);
    await service.load();
    let caught: unknown;
    try {
      await service.createSetlist('Gig');
    } catch (error) {
      caught = error;
    }
    expect(isPremiumFeatureError(caught)).toBe(true);
    expect((caught as { featureId: string }).featureId).toBe(Features.SETLISTS);
  });

  it('keeps setlists made while Pro, and still allows deleting them', async () => {
    const storage = new MemoryStorage();
    const pro = createService(true, storage);
    await pro.load();
    const setlist = await pro.createSetlist('Old gig');
    await pro.addSong(setlist.id, 1);

    const free = createService(false, storage);
    await free.load();
    expect(free.getSetlists()).toHaveLength(1);
    await expect(free.addSong(setlist.id, 2)).rejects.toMatchObject({ name: 'PremiumFeatureError' });
    await free.deleteSetlist(setlist.id);
    expect(free.getSetlists()).toEqual([]);
  });
});

describe('migrateSetlists', () => {
  it('ignores missing or malformed data', () => {
    expect(migrateSetlists(undefined)).toEqual([]);
    expect(migrateSetlists({ setlists: 'nope' })).toEqual([]);
    const result = migrateSetlists({ setlists: [{ id: 'a', name: 'A', songIds: [1, 'x', 2] }, { name: 'no id' }] });
    expect(result).toHaveLength(1);
    expect(result[0].songIds).toEqual([1, 2]);
  });
});
