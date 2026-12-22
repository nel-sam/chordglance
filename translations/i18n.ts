import { getLocales, Locale } from 'expo-localization';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';
import es from './es.json';

const resources = {
  en: { translation: en },
  es: { translation: es },
};

export const FALLBACK_LANGUAGE = 'en';

/** The first of the device's preferred languages the app has translations for, else English. */
export function pickLanguage(locales: Pick<Locale, 'languageCode'>[]): string {
  const match = locales.find((locale) => locale.languageCode && locale.languageCode in resources);
  return match?.languageCode ?? FALLBACK_LANGUAGE;
}

function deviceLocales(): Pick<Locale, 'languageCode'>[] {
  try {
    return getLocales();
  } catch {
    return [];
  }
}

i18next.use(initReactI18next).init({
  interpolation: {
    escapeValue: false,
  },
  lng: pickLanguage(deviceLocales()),
  fallbackLng: FALLBACK_LANGUAGE,
  resources,
});
