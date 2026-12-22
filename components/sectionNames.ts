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

/**
 * The section's title, or "Section 2" when it has no type, numbered by its place in the song.
 * Use this wherever a section is shown by name.
 */
export function sectionName(
  section: Pick<SongSection, 'id' | 'label' | 'customName'>,
  sections: readonly Pick<SongSection, 'id'>[],
  t: TFunction,
): string {
  return (
    sectionTitle(section, t) ||
    t('section-number', { number: sections.findIndex((item) => item.id === section.id) + 1 })
  );
}
