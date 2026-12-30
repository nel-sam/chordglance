/**
 * Text and View in the app's theme. Text uses Archivo at the weight its style asks for,
 * and draws ♯ ♭ ♮ in the system font because Archivo does not have them.
 */

import { ReactNode } from 'react';
import { Text as DefaultText, View as DefaultView, StyleSheet, TextStyle } from 'react-native';

import Colors, { ThemeColors } from '../constants/Colors';
import { archivoFamily, Fonts, SYSTEM_FONT } from '../constants/theme';
import useColorScheme from '../hooks/useColorScheme';

export function useThemeColor(props: { light?: string; dark?: string }, colorName: keyof ThemeColors) {
  const theme = useColorScheme();
  return props[theme] ?? Colors[theme][colorName];
}

type ThemeProps = {
  lightColor?: string;
  darkColor?: string;
};

export type TextProps = ThemeProps & DefaultText['props'];
export type ViewProps = ThemeProps & DefaultView['props'];

const MUSIC_SYMBOLS = /([♯♭♮])/;

/** Wraps ♯ ♭ ♮ in the system font, keeping the surrounding style. */
export function withMusicSymbols(children: ReactNode, fontFamily: string | undefined): ReactNode {
  if (typeof children !== 'string' || !MUSIC_SYMBOLS.test(children)) {
    return children;
  }
  // Narrow chord text is bold; match it in the fallback font.
  const symbolStyle: TextStyle = { fontFamily: SYSTEM_FONT, fontWeight: fontFamily === Fonts.medium ? '500' : '700' };
  return children.split(MUSIC_SYMBOLS).map((part, index) =>
    MUSIC_SYMBOLS.test(part) ? (
      <DefaultText key={index} style={symbolStyle}>
        {part}
      </DefaultText>
    ) : (
      part
    ),
  );
}

export function Text(props: TextProps) {
  const { style, lightColor, darkColor, children, ...otherProps } = props;
  const color = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  const flat = StyleSheet.flatten(style) ?? {};
  const fontFamily = flat.fontFamily ?? archivoFamily(flat.fontWeight);
  // The family already carries the weight; a fontWeight on a custom font breaks it on Android.
  const fontStyle: TextStyle = { fontFamily, fontWeight: undefined };

  return (
    <DefaultText style={[{ color }, style, fontStyle]} {...otherProps}>
      {withMusicSymbols(children, fontFamily)}
    </DefaultText>
  );
}

/**
 * A plain View. It paints a background only when given lightColor or darkColor: screens get theirs
 * from the navigator, and a default fill would show as a band inside dialogs, cards and sheets.
 */
export function View(props: ViewProps) {
  const { style, lightColor, darkColor, ...otherProps } = props;
  const scheme = useColorScheme();
  const backgroundColor = scheme === 'dark' ? darkColor : lightColor;

  return <DefaultView style={[backgroundColor ? { backgroundColor } : null, style]} {...otherProps} />;
}
