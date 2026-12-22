import { Pressable, StyleProp, StyleSheet, TextStyle, View, ViewStyle } from 'react-native';

import { Fonts, Radius, sliceCorners, Spacing } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { Text } from '../Themed';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
}

/**
 * A sliced group of choices.
 * `tab`: view and edit tabs; the selected item is drawn in the text colour.
 * `choice`: form values such as key or time signature; the selected item is drawn in accent.
 * With `columns`, items wrap into rows of equal width; otherwise they share one row by content.
 */
export function SegmentedControl<T extends string>({
  options,
  selected,
  onSelect,
  variant = 'choice',
  columns,
  height = 48,
  narrow,
  fontSize = 17,
  outerRadius = Radius.control,
  background,
  style,
  textStyle,
}: {
  options: readonly SegmentOption<T>[];
  selected: T | null | undefined;
  onSelect: (value: T) => void;
  variant?: 'tab' | 'choice';
  columns?: number;
  height?: number;
  /** Use the narrow chord font, for keys and time signatures. */
  narrow?: boolean;
  fontSize?: number;
  outerRadius?: number;
  /** Fill for unselected items. Defaults to surfaceRaised. */
  background?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const { colors } = useTheme();
  const perRow = columns ?? options.length;
  const rows: SegmentOption<T>[][] = [];
  for (let start = 0; start < options.length; start += perRow) {
    rows.push(options.slice(start, start + perRow));
  }

  return (
    <View accessibilityRole={variant === 'tab' ? 'tablist' : undefined} style={[styles.group, style]}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((option, columnIndex) => {
            const index = rowIndex * perRow + columnIndex;
            const isSelected = option.value === selected;
            const fill = isSelected ? (variant === 'tab' ? colors.text : colors.accent) : background ?? colors.surfaceRaised;
            const foreground = isSelected ? (variant === 'tab' ? colors.background : colors.onAccent) : colors.text;
            return (
              <Pressable
                key={option.value}
                accessibilityRole={variant === 'tab' ? 'tab' : 'button'}
                accessibilityLabel={option.accessibilityLabel}
                accessibilityState={{ selected: isSelected, disabled: option.disabled }}
                disabled={option.disabled}
                onPress={() => onSelect(option.value)}
                style={({ pressed }) => [
                  styles.item,
                  columns ? styles.equal : styles.byContent,
                  sliceCorners(index, options.length, perRow, outerRadius),
                  { minHeight: height, backgroundColor: fill, opacity: option.disabled ? 0.35 : pressed ? 0.75 : 1 },
                ]}>
                <Text
                  // Labels stay on one line and shrink to fit, so a narrow screen or large text never cuts them off.
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.5}
                  style={[
                    styles.label,
                    { fontFamily: narrow ? Fonts.narrow : Fonts.bold, fontSize, color: foreground },
                    textStyle,
                  ]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
          {/* Keep equal-width items aligned on a short last row. */}
          {columns && row.length < perRow
            ? Array.from({ length: perRow - row.length }, (_, index) => <View key={`spacer-${index}`} style={styles.equal} />)
            : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.sliceGap,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.sliceGap,
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  equal: {
    flex: 1,
    flexBasis: 0,
    paddingHorizontal: 4,
  },
  byContent: {
    flexGrow: 1,
    flexShrink: 1,
    paddingHorizontal: 10,
  },
  label: {
    textAlign: 'center',
  },
});
