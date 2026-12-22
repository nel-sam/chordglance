import { describe, expect, it } from '@jest/globals';

import { pickLanguage } from '../i18n';

describe('pickLanguage', () => {
  it('uses the device language when the app has it', () => {
    expect(pickLanguage([{ languageCode: 'es' }])).toBe('es');
    expect(pickLanguage([{ languageCode: 'en' }])).toBe('en');
  });

  it('takes the first supported language in the device preference order', () => {
    expect(pickLanguage([{ languageCode: 'fr' }, { languageCode: 'es' }, { languageCode: 'en' }])).toBe('es');
  });

  it('falls back to English', () => {
    expect(pickLanguage([{ languageCode: 'de' }])).toBe('en');
    expect(pickLanguage([{ languageCode: null }])).toBe('en');
    expect(pickLanguage([])).toBe('en');
  });
});
