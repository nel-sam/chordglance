/**
 * Design tokens. Every screen takes its colours from here.
 * `onAccent` is for text and icons on `accent`; it is never white.
 * `accentText` is for orange text and icons on a plain background.
 */
export interface ThemeColors {
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  accentText: string;
  /** Labels on the bottom sheet, which sits on surfaceRaised. */
  sheetLabel: string;
  scrim: string;
  danger: string;
  onDanger: string;
}

const light: ThemeColors = {
  background: '#FFFFFF',
  surface: '#F6F3F0',
  surfaceRaised: '#ECE7E2',
  border: '#D2CAC3',
  text: '#14110F',
  textMuted: '#6B625B',
  accent: '#FF6B00',
  onAccent: '#0A0A0A',
  accentText: '#A84300',
  sheetLabel: '#6B625B',
  scrim: '#00000066',
  danger: '#B3261E',
  onDanger: '#FFFFFF',
};

const dark: ThemeColors = {
  background: '#0A0A0A',
  surface: '#181513',
  surfaceRaised: '#211E1C',
  border: '#3A3532',
  text: '#F5F1EC',
  textMuted: '#A89F97',
  accent: '#FF6B00',
  onAccent: '#0A0A0A',
  accentText: '#FF8A33',
  sheetLabel: '#B5ACA4',
  scrim: '#000000AA',
  danger: '#FFB4AB',
  onDanger: '#690005',
};

export type SectionTone = 'verse' | 'preChorus' | 'chorus' | 'feature' | 'neutral';

export interface ToneColors {
  fill: string;
  text: string;
}

export const sectionToneColors: Record<'light' | 'dark', Record<SectionTone, ToneColors>> = {
  dark: {
    verse: { fill: '#6B300A', text: '#FFE3CC' },
    preChorus: { fill: '#A84A0C', text: '#FFFFFF' },
    chorus: { fill: '#FF6B00', text: '#0A0A0A' },
    feature: { fill: '#F5F1EC', text: '#0A0A0A' },
    neutral: { fill: '#3A3532', text: '#F5F1EC' },
  },
  light: {
    verse: { fill: '#FFD0AB', text: '#4A1F00' },
    preChorus: { fill: '#FFA05C', text: '#2B1200' },
    chorus: { fill: '#FF6B00', text: '#0A0A0A' },
    feature: { fill: '#14110F', text: '#FFFFFF' },
    neutral: { fill: '#D2CAC3', text: '#14110F' },
  },
};

const Colors: Record<'light' | 'dark', ThemeColors> = { light, dark };

export default Colors;
