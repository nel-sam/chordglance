import { forwardRef } from 'react';
import { StyleProp, StyleSheet, TextInput, TextInputProps, View, ViewStyle } from 'react-native';

import { Fonts, Radius, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { Text } from '../Themed';

/** A labelled text input. The label doubles as the accessibility label. */
export const TextField = forwardRef<TextInput, TextInputProps & {
  label: string;
  background?: string;
  containerStyle?: StyleProp<ViewStyle>;
}>(function TextField({ label, background, containerStyle, style, ...inputProps }, ref) {
  const { colors } = useTheme();
  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={[Type.label, { color: colors.textMuted }]}>{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        {...inputProps}
        style={[
          styles.input,
          inputProps.multiline ? styles.multiline : null,
          { backgroundColor: background ?? colors.surface, borderColor: colors.border, color: colors.text },
          style,
        ]}
      />
    </View>
  );
});

export const fieldStyles = StyleSheet.create({
  input: {
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: Radius.control,
    fontFamily: Fonts.medium,
    fontSize: 19,
  },
});

const styles = StyleSheet.create({
  field: {
    gap: 8,
  },
  input: fieldStyles.input,
  multiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
});
