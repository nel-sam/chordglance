import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';

import { Radius } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';

/** A 44 × 44 icon-only button. Always give it a label. */
export function IconButton({
  icon,
  label,
  onPress,
  color,
  background,
  size = 20,
  selected,
  disabled,
  style,
  testID,
}: {
  icon: IconDefinition;
  label: string;
  onPress?: () => void;
  color?: string;
  background?: string;
  size?: number;
  /** For toggles such as favourite: reported to screen readers. */
  selected?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? { disabled } : { selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background ?? colors.surfaceRaised, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
        style,
      ]}>
      <FontAwesomeIcon icon={icon} size={size} color={color ?? colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
