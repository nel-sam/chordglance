import Colors, { SectionTone, sectionToneColors, ThemeColors, ToneColors } from '../constants/Colors';
import useColorScheme from './useColorScheme';

export interface Theme {
  scheme: 'light' | 'dark';
  colors: ThemeColors;
  tones: Record<SectionTone, ToneColors>;
}

/** The current colour tokens and section tones. */
export default function useTheme(): Theme {
  const scheme = useColorScheme();
  return { scheme, colors: Colors[scheme], tones: sectionToneColors[scheme] };
}
