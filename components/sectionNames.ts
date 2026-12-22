import { TFunction } from 'i18next';

import { SongSection } from '../models/chords';
import { SongSections } from '../models/enums';

export function sectionTranslationKey(section: SongSections) {
  const sectionName = SongSections[section].replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  return `section-${sectionName}`;
}

/** "Verse / Intro", or a custom section type name. */
export function sectionTitle(section: Pick<SongSection, 'label' | 'customName'>, t: TFunction): string {
  const names = section.label.map((label) => t(sectionTranslationKey(label)));
  if (section.customName) {
    names.push(section.customName);
  }
  return names.join(' / ');
}
