import { DEV_FORCE_PRO } from '../config/dev';
import { bundledSongs } from '../state/data';
import { FavoritesService } from './favoritesService';
import { DevFlagEntitlementSource, PremiumService } from './premium';
import { SetlistService } from './setlistService';
import { SettingsService } from './settingsService';
import { SongService } from './songService';
import { appStorage } from './storage';

// App-wide service instances. To sell Pro, swap DevFlagEntitlementSource for a purchase-backed source.
export const premiumService = new PremiumService(new DevFlagEntitlementSource(DEV_FORCE_PRO));
export const settingsService = new SettingsService(appStorage);
export const songService = new SongService(appStorage, premiumService, bundledSongs);
export const setlistService = new SetlistService(appStorage, premiumService);
export const favoritesService = new FavoritesService(appStorage);

songService.onSongDeleted((songId) => {
  void setlistService.removeSongEverywhere(songId);
  void favoritesService.setFavorite(songId, false);
});

let loading: Promise<void> | undefined;

/**
 * Erase everything the user has saved on this device: their songs and edits, setlists,
 * favorites and settings. The songs that come with the app are restored.
 */
export async function eraseAllData(): Promise<void> {
  // Finish loading first so a late load cannot overwrite the reset state.
  await loadAppData();
  await Promise.all([
    songService.reset(),
    setlistService.reset(),
    favoritesService.reset(),
    settingsService.reset(),
  ]);
}

export function loadAppData(): Promise<void> {
  loading ??= Promise.all([
    settingsService.load(),
    songService.load(),
    setlistService.load(),
    favoritesService.load(),
  ]).then(() => undefined);
  return loading;
}
