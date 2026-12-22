import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderRouter } from 'expo-router/testing-library';
import i18n from 'i18next';

import '../translations/i18n';
import { favoritesService, setlistService, settingsService, songService } from '../services';

/** Clear storage, seed it, and load the app's services from it, as a fresh launch would. */
export async function resetAppData(stored: Record<string, unknown> = {}) {
  await AsyncStorage.clear();
  for (const [key, value] of Object.entries(stored)) {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  }
  await Promise.all([settingsService.load(), songService.load(), setlistService.load(), favoritesService.load()]);
  await i18n.changeLanguage('en');
}

export async function readStored(key: string): Promise<unknown> {
  const raw = await AsyncStorage.getItem(key);
  return raw === null ? undefined : JSON.parse(raw);
}

/** Render the real app (every route in app/) starting at a URL. */
export function renderApp(initialUrl = '/') {
  return renderRouter('./app', { initialUrl });
}

export function customSongs(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: 1000 + index,
    name: `Custom ${index + 1}`,
    artist: 'Me',
    sourceType: 'custom',
    sections: [{ id: `c${index}`, label: [0], chords: [{ root: 'C' }] }],
  }));
}
