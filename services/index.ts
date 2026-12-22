import { DEV_FORCE_PRO } from '../config/dev';
import { bundledSongs } from '../state/data';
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

songService.onSongDeleted((songId) => {
  void setlistService.removeSongEverywhere(songId);
});

let loading: Promise<void> | undefined;

export function loadAppData(): Promise<void> {
  loading ??= Promise.all([settingsService.load(), songService.load(), setlistService.load()]).then(() => undefined);
  return loading;
}
