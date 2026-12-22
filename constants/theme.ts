import { Platform, TextStyle, ViewStyle } from 'react-native';

import { SongSection } from '../models/chords';
import { SongSections } from '../models/enums';
import { SectionTone } from './Colors';

/** Font family names as registered in hooks/useCachedResources.ts. */
export const Fonts = {
  medium: 'Archivo_500Medium',
  semiBold: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
  extraBold: 'Archivo_800ExtraBold',
  /** Chords, keys and time signatures. */
  narrow: 'ArchivoNarrow_700Bold',
} as const;

/** The system font, for characters Archivo does not have (♯ ♭ ♮). */
export const SYSTEM_FONT = Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' });

/**
 * Custom fonts carry their weight in the family name; Android ignores fontWeight for them.
 * Maps a fontWeight to the matching Archivo family.
 */
export function archivoFamily(weight: TextStyle['fontWeight']): string {
  switch (String(weight ?? '')) {
  case '800':
  case '900':
  case 'heavy':
  case 'black':
    return Fonts.extraBold;
  case '700':
  case 'bold':
    return Fonts.bold;
  case '600':
  case 'semibold':
    return Fonts.semiBold;
  default:
    return Fonts.medium;
  }
}

export const Type = {
  title: { fontFamily: Fonts.extraBold, fontSize: 36, lineHeight: 42, letterSpacing: -0.8 },
  songName: { fontFamily: Fonts.bold, fontSize: 20, lineHeight: 26 },
  sectionName: { fontFamily: Fonts.bold, fontSize: 17, lineHeight: 22 },
  button: { fontFamily: Fonts.bold, fontSize: 17, lineHeight: 22 },
  meta: { fontFamily: Fonts.medium, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: Fonts.semiBold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: Fonts.medium, fontSize: 16, lineHeight: 22 },
} satisfies Record<string, TextStyle>;

export const Radius = {
  card: 20,
  button: 18,
  control: 14,
  sheet: 28,
  /** Inner corners of a sliced group. */
  slice: 4,
} as const;

export const Spacing = {
  screen: 16,
  block: 16,
  /** Gap inside a sliced group of controls and in the structure map. */
  sliceGap: 3,
  /** Gap between chord tiles. */
  tileGap: 4,
} as const;

/**
 * Corner radii for item `index` of a sliced group laid out in rows of `columns`.
 * The group's outer corners are round, every inner corner is tight.
 */
export function sliceCorners(index: number, count: number, columns: number, outer: number, inner = Radius.slice): ViewStyle {
  const rows = Math.ceil(count / columns);
  const row = Math.floor(index / columns);
  const column = index % columns;
  const lastInRow = column === columns - 1 || index === count - 1;
  const firstRow = row === 0;
  const lastRow = row === rows - 1;
  // On a short last row, the item above the empty space owns the bottom-right corner.
  const aboveGap = row === rows - 2 && column === columns - 1 && count % columns !== 0;
  return {
    borderTopLeftRadius: firstRow && column === 0 ? outer : inner,
    borderTopRightRadius: firstRow && lastInRow ? outer : inner,
    borderBottomLeftRadius: lastRow && column === 0 ? outer : inner,
    borderBottomRightRadius: (lastRow && lastInRow) || aboveGap ? outer : inner,
  };
}

/** The tone a section is drawn in. Its first type decides; custom-only sections are neutral. */
export function sectionTone(section: Pick<SongSection, 'label'>): SectionTone {
  const type = section.label[0];
  switch (type) {
  case SongSections.Verse:
    return 'verse';
  case SongSections.PreChorus:
    return 'preChorus';
  case SongSections.Chorus:
    return 'chorus';
  case SongSections.Bridge:
  case SongSections.Solo:
  case SongSections.Instrumental:
    return 'feature';
  default:
    return 'neutral';
  }
}

const SECTION_ABBREVIATIONS: Record<SongSections, string> = {
  [SongSections.Intro]: 'I',
  [SongSections.Verse]: 'V',
  [SongSections.PreChorus]: 'P',
  [SongSections.Chorus]: 'C',
  [SongSections.Bridge]: 'B',
  [SongSections.Solo]: 'S',
  [SongSections.Instrumental]: 'In',
  [SongSections.Interlude]: 'Il',
  [SongSections.Outro]: 'O',
};

/** Short label for the structure map: V, C, In, Il… Custom types use their first letter. */
export function sectionAbbreviation(section: Pick<SongSection, 'label' | 'customName'>): string {
  if (section.label.length > 0) {
    return SECTION_ABBREVIATIONS[section.label[0]] ?? '';
  }
  return (section.customName?.trim().charAt(0) ?? '').toUpperCase();
}
