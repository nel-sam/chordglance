// Values are stored as numbers in saved songs: only ever append new members.
export enum SongSections {
  Verse,
  Chorus,
  Intro,
  Outro,
  Bridge,
  Instrumental,
  Interlude,
  PreChorus,
  Solo,
}

/** Section types every user can pick. Pro users can also create their own named types. */
export const predefinedSectionTypes: SongSections[] = [
  SongSections.Intro,
  SongSections.Verse,
  SongSections.PreChorus,
  SongSections.Chorus,
  SongSections.Bridge,
  SongSections.Solo,
  SongSections.Instrumental,
  SongSections.Interlude,
  SongSections.Outro,
];
