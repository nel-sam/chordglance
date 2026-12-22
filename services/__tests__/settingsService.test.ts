import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { MemoryStorage } from '../../test-utils/memoryStorage';
import { DEFAULT_SETTINGS, migrateSettings, SETTINGS_STORAGE_KEY, SettingsService } from '../settingsService';

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('migrateSettings', () => {
  it('uses defaults when nothing is stored', () => {
    expect(migrateSettings(undefined).settings).toEqual(DEFAULT_SETTINGS);
    expect(migrateSettings('nonsense').settings).toEqual(DEFAULT_SETTINGS);
  });

  it('defaults to the compact view', () => {
    expect(DEFAULT_SETTINGS.defaultVisualization).toBe('compact');
  });

  it('replaces invalid values with defaults and keeps valid ones', () => {
    const { settings } = migrateSettings({ version: 1, defaultVisualization: 'hologram', theme: 'dark', nashvilleKeyMode: 7 });
    expect(settings).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' });
  });

  it('upgrades settings without a version', () => {
    expect(migrateSettings({ defaultVisualization: 'jazz' }).settings).toEqual({
      ...DEFAULT_SETTINGS,
      defaultVisualization: 'jazz',
    });
  });

  it('keeps unknown keys', () => {
    expect(migrateSettings({ version: 1, somethingElse: true }).extra).toEqual({ somethingElse: true });
  });
});

describe('SettingsService', () => {
  it('loads defaults on first launch', async () => {
    const service = new SettingsService(new MemoryStorage());
    await service.load();
    expect(service.get()).toEqual(DEFAULT_SETTINGS);
  });

  it('saves a versioned structure that survives a restart', async () => {
    const storage = new MemoryStorage();
    const first = new SettingsService(storage);
    await first.load();
    await first.update({ defaultVisualization: 'nashville', nashvilleKeyMode: 'transposed' });

    expect(storage.json(SETTINGS_STORAGE_KEY)).toEqual({
      version: 1,
      defaultVisualization: 'nashville',
      theme: 'system',
      nashvilleKeyMode: 'transposed',
    });

    const afterRestart = new SettingsService(storage);
    await afterRestart.load();
    expect(afterRestart.get().defaultVisualization).toBe('nashville');
  });

  it('does not overwrite unrelated stored settings', async () => {
    const storage = new MemoryStorage({ [SETTINGS_STORAGE_KEY]: { version: 1, metronomeVolume: 0.4 } });
    const service = new SettingsService(storage);
    await service.load();
    await service.update({ theme: 'light' });
    expect(storage.json(SETTINGS_STORAGE_KEY)).toMatchObject({ metronomeVolume: 0.4, theme: 'light' });
  });

  it('recovers from corrupt JSON and keeps a backup of it', async () => {
    const storage = new MemoryStorage({ [SETTINGS_STORAGE_KEY]: '{not json' });
    const service = new SettingsService(storage);
    await service.load();
    expect(service.get()).toEqual(DEFAULT_SETTINGS);
    expect(storage.data.get(`${SETTINGS_STORAGE_KEY}.corrupt-backup`)).toBe('{not json');
  });

  it('keeps working in memory when storage fails, without overwriting unreadable data', async () => {
    const storage = new MemoryStorage({ [SETTINGS_STORAGE_KEY]: { version: 1, theme: 'dark' } });
    storage.failReads = true;
    const service = new SettingsService(storage);
    await service.load();
    expect(service.get()).toEqual(DEFAULT_SETTINGS);

    await service.update({ defaultVisualization: 'table' });
    expect(service.get().defaultVisualization).toBe('table');
    expect(storage.json(SETTINGS_STORAGE_KEY)).toEqual({ version: 1, theme: 'dark' });
  });

  it('keeps the new value in memory when a write fails', async () => {
    const storage = new MemoryStorage();
    const service = new SettingsService(storage);
    await service.load();
    storage.failWrites = true;
    await expect(service.update({ defaultVisualization: 'jazz' })).resolves.toBeUndefined();
    expect(service.get().defaultVisualization).toBe('jazz');
  });
});
