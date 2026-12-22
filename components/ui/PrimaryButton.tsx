import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';

import { Radius, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { Text } from '../Themed';

export type ButtonVariant = 'accent' | 'raised' | 'inverse';

/** A full-size button. `accent` is the main action; `inverse` uses the text colour as its fill. */
export function PrimaryButton({
  label,
  onPress,
  icon,
  variant = 'accent',
  disabled,
  style,
  height = 56,
  fill,
  textColor,
  accessibilityLabel,
  testID,
  singleLine,
}: {
  label: string;
  onPress: () => void;
  icon?: IconDefinition;
  variant?: ButtonVariant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  height?: number;
  /** Overrides the variant's colours, e.g. for section-coloured buttons. */
  fill?: string;
  textColor?: string;
  accessibilityLabel?: string;
  testID?: string;
  /** Keep the label on one line, shrinking it when space is tight, for short labels in narrow buttons. */
  singleLine?: boolean;
}) {
  const { colors } = useTheme();
  const background = fill ?? (variant === 'accent' ? colors.accent : variant === 'inverse' ? colors.text : colors.surfaceRaised);
  const foreground = textColor ?? (variant === 'accent' ? colors.onAccent : variant === 'inverse' ? colors.background : colors.text);

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { minHeight: height, backgroundColor: background, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {icon ? <FontAwesomeIcon icon={icon} size={18} color={foreground} /> : null}
      <Text
        numberOfLines={singleLine ? 1 : undefined}
        adjustsFontSizeToFit={singleLine}
        minimumFontScale={0.5}
        style={[Type.button, styles.label, { color: foreground }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: {
    flexShrink: 1,
    textAlign: 'center',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 18,
    borderRadius: Radius.button,
  },
});
