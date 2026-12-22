import { describe, expect, it } from '@jest/globals';
import i18n from 'i18next';

import '../../translations/i18n';
import { SongSections } from '../../models/enums';
import { sectionName, sectionTitle } from '../sectionNames';

const t = i18n.t.bind(i18n);
const sections = [
  { id: 'a', label: [SongSections.Verse, SongSections.Intro] },
  { id: 'b', label: [], customName: 'Breakdown' },
  { id: 'c', label: [] },
];

describe('section names', () => {
  it('joins the types, custom type last', () => {
    expect(sectionTitle(sections[0], t)).toBe('Verse / Intro');
    expect(sectionTitle({ label: [SongSections.Chorus], customName: 'Big' }, t)).toBe('Chorus / Big');
  });

  it('names a section with no type by its place in the song', () => {
    expect(sectionTitle(sections[2], t)).toBe('');
    expect(sectionName(sections[2], sections, t)).toBe('Section 3');
    expect(sectionName(sections[0], sections, t)).toBe('Verse / Intro');
    expect(sectionName(sections[1], sections, t)).toBe('Breakdown');
  });
});
