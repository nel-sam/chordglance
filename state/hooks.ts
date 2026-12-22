import { favoritesService, setlistService, settingsService, songService } from '../services';
import { useStore } from './createStore';

export function useLibrary() {
  return useStore(songService.store);
}

export function useSettings() {
  return useStore(settingsService.store);
}

export function useSetlists() {
  return useStore(setlistService.store);
}

export function useFavorites() {
  return useStore(favoritesService.store);
}
