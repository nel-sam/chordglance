import { useState } from 'react';
import { StyleProp, StyleSheet, TextStyle, View, ViewStyle } from 'react-native';

import { Fonts } from '../../constants/theme';
import { fitFontSize } from '../song/layout';
import { Text } from '../Themed';

/**
 * A chord name in the narrow font, on one line, shrunk to fit its box.
 * Long chords such as F♯m7♭5 get smaller; they are never cut off or wrapped.
 * The size comes from fitFontSize only. Do not add adjustsFontSizeToFit: on iOS it shrank
 * whole rows of chords to an unreadable size and never let them grow back.
 */
export function ChordText({
  children,
  size,
  color,
  align = 'center',
  style,
  containerStyle,
  padding = 6,
}: {
  children: string;
  size: number;
  color: string;
  align?: 'center' | 'left';
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  /** Horizontal space kept free on each side. */
  padding?: number;
}) {
  const [width, setWidth] = useState(0);
  const fontSize = width > 0 ? fitFontSize(children, size, width - padding * 2) : size;

  return (
    <View
      style={[styles.box, { alignItems: align === 'center' ? 'center' : 'flex-start' }, containerStyle]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1}
        style={[styles.text, { fontSize, lineHeight: Math.round(fontSize * 1.15), color }, style]}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    alignSelf: 'stretch',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  text: {
    fontFamily: Fonts.narrow,
    includeFontPadding: false,
  },
});
