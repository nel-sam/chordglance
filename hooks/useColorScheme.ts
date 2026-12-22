import { useColorScheme as _useColorScheme } from 'react-native';

import { useSettings } from '../state/hooks';

/** The colour scheme to draw with: the user's theme setting, or the system's when set to "system". */
export default function useColorScheme(): 'light' | 'dark' {
  const systemScheme = _useColorScheme();
  const { theme } = useSettings();
  if (theme !== 'system') {
    return theme;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}
