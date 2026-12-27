import { DEV_FORCE_PRO } from '../config/dev';
import { adMobSdk, interstitialUnitId } from './adMob';
import { AdsService } from './ads';
import { bundledSongs } from '../state/data';
import { FavoritesService } from './favoritesService';
import { DevFlagEntitlementSource, PremiumService } from './premium';
import { revenueCatApiKey, revenueCatClient } from './purchases';
import { RevenueCatEntitlementSource } from './revenueCat';
import { SetlistService } from './setlistService';
import { SettingsService } from './settingsService';
import { SongService } from './songService';
import { appStorage } from './storage';

// App-wide service instances.
const devSource = new DevFlagEntitlementSource(DEV_FORCE_PRO);
/** Pro bought through RevenueCat. Null while the development flag unlocks Pro instead. */
export const revenueCat = devSource.getEntitlements().size > 0
  ? null
  : new RevenueCatEntitlementSource(revenueCatApiKey() ? revenueCatClient : null, revenueCatApiKey());
export const premiumService = new PremiumService(revenueCat ?? devSource);
export const settingsService = new SettingsService(appStorage);
export const songService = new SongService(appStorage, premiumService, bundledSongs);
export const setlistService = new SetlistService(appStorage, premiumService);
export const favoritesService = new FavoritesService(appStorage);
/** Ads for Free users. AdsController starts and stops it as the Pro status changes. */
export const adsService = new AdsService(adMobSdk, interstitialUnitId, appStorage);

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
  // Pro status arrives on its own; the app does not wait for the store.
  revenueCat?.start();
  loading ??= Promise.all([
    settingsService.load(),
    songService.load(),
    setlistService.load(),
    favoritesService.load(),
  ]).then(() => undefined);
  return loading;
}
