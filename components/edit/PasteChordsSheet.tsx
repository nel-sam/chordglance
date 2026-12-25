import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Spacing, Type } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { Text } from '../Themed';
import { BottomSheet } from '../ui/BottomSheet';
import { IconButton } from '../ui/IconButton';
import { PrimaryButton } from '../ui/PrimaryButton';
import { TextField } from '../ui/TextField';

/**
 * Paste a chord sheet to fill in a new song. `onImport` returns false when the text holds no
 * chords, and the sheet stays open with a hint. On iPhone the text field also offers Scan Text,
 * which reads a printed chord sheet with the camera.
 */
export function PasteChordsSheet({
  visible,
  replacesSections,
  onImport,
  onClose,
}: {
  visible: boolean;
  /** The draft already has chords, which an import would replace. */
  replacesSections: boolean;
  onImport: (text: string) => boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [notFound, setNotFound] = useState(false);

  function close() {
    setNotFound(false);
    onClose();
  }

  function submit() {
    if (onImport(text)) {
      setText('');
      setNotFound(false);
    } else {
      setNotFound(true);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={close} testID="paste-chords-sheet">
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[Type.songName, { color: colors.text }]}>
          {t('paste-chords')}
        </Text>
        <IconButton icon={faXmark} label={t('close')} onPress={close} background={colors.border} />
      </View>
      <View style={styles.body}>
        <Text style={[Type.meta, { color: colors.sheetLabel }]}>{t('paste-chords-message')}</Text>
        <TextField
          label={t('paste-chords-field')}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setNotFound(false);
          }}
          placeholder={t('paste-chords-placeholder')}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          background={colors.background}
          style={styles.field}
        />
        {notFound ? (
          <Text accessibilityRole="alert" style={[Type.label, { color: colors.accentText }]}>
            {t('paste-chords-none')}
          </Text>
        ) : null}
        {replacesSections ? (
          <Text style={[Type.meta, { color: colors.sheetLabel }]}>{t('paste-chords-replace')}</Text>
        ) : null}
        <PrimaryButton label={t('paste-chords-import')} onPress={submit} disabled={!text.trim()} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screen,
  },
  body: {
    gap: 14,
    paddingHorizontal: Spacing.screen,
    paddingTop: 10,
  },
  field: {
    minHeight: 180,
    maxHeight: 300,
    fontSize: 16,
  },
});
