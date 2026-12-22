import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, TextInput } from 'react-native';

import Colors from '../constants/Colors';
import useColorScheme from '../hooks/useColorScheme';
import { Text, View } from './Themed';

/**
 * Small centred dialog. With `label` it asks for a name; without one it is a confirmation.
 */
export function NameDialog({
  visible,
  title,
  message,
  label,
  initialValue = '',
  submitLabel,
  destructive = false,
  onCancel,
  onSubmit,
}: {
  visible: boolean;
  title: string;
  message?: string;
  label?: string;
  initialValue?: string;
  submitLabel?: string;
  destructive?: boolean;
  onCancel: () => void;
  onSubmit: (value: string) => void;
}) {
  const { t } = useTranslation();
  const colors = Colors[useColorScheme()];
  const [value, setValue] = useState(initialValue);
  const needsValue = label !== undefined;
  const canSubmit = !needsValue || value.trim().length > 0;

  useEffect(() => {
    if (visible) {
      setValue(initialValue);
    }
  }, [visible, initialValue]);

  function submit() {
    if (canSubmit) {
      onSubmit(value.trim());
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.overlay, { backgroundColor: colors.scrim }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={onCancel} style={StyleSheet.absoluteFill} />
        <View style={[styles.dialog, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {message ? <Text style={[styles.message, { color: colors.textMuted }]}>{message}</Text> : null}
          {needsValue ? (
            <View style={[styles.inputFrame, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <TextInput
                accessibilityLabel={label}
                autoFocus
                autoCapitalize="words"
                placeholder={label}
                placeholderTextColor={colors.textMuted}
                value={value}
                onChangeText={setValue}
                onSubmitEditing={submit}
                style={[styles.input, { color: colors.text }]}
              />
            </View>
          ) : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={[styles.button, styles.secondary, { borderColor: colors.border }]}>
              <Text style={[styles.buttonText, { color: colors.text }]}>{t('cancel')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit }}
              disabled={!canSubmit}
              onPress={submit}
              style={[
                styles.button,
                {
                  backgroundColor: !canSubmit
                    ? colors.border
                    : destructive ? colors.danger : colors.accent,
                },
              ]}>
              <Text
                style={[
                  styles.buttonText,
                  { color: !canSubmit ? colors.textMuted : destructive ? colors.onDanger : colors.onAccent },
                ]}>
                {submitLabel ?? t('save')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 420,
    padding: 22,
    gap: 14,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  message: {
    fontSize: 15,
    lineHeight: 21,
  },
  inputFrame: {
    borderWidth: 1,
    borderRadius: 14,
  },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  secondary: {
    borderWidth: 1,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
