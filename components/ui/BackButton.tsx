import { faChevronLeft, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Href, router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import useTheme from '../../hooks/useTheme';
import { IconButton } from './IconButton';

/**
 * Header back button. Goes back when there is somewhere to go back to; otherwise (the app was
 * opened straight onto this screen) it goes to `fallback`, so no screen is a dead end.
 */
export function BackButton({ fallback = '/', variant = 'back' }: { fallback?: Href; variant?: 'back' | 'close' }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallback);
    }
  }

  return (
    <IconButton
      testID="header-back"
      icon={variant === 'close' ? faXmark : faChevronLeft}
      label={variant === 'close' ? t('close') : t('back')}
      onPress={goBack}
      color={colors.accentText}
      background="transparent"
    />
  );
}
