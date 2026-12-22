import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackButton } from '../components/ui/BackButton';
import { Fonts } from '../constants/theme';
import useCachedResources from '../hooks/useCachedResources';
import useReducedMotion from '../hooks/useReducedMotion';
import useTheme from '../hooks/useTheme';
import { PremiumProvider } from '../state/PremiumProvider';
import '../translations/i18n';

export default function RootLayout() {
  const isLoadingComplete = useCachedResources();
  const { scheme, colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const { t } = useTranslation();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accentText,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      notification: colors.accent,
    },
  } as unknown as ReactNavigation.Theme;

  if (!isLoadingComplete) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PremiumProvider>
          <ThemeProvider value={theme}>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.background },
                headerShadowVisible: false,
                headerTintColor: colors.accentText,
                headerTitleStyle: { fontFamily: Fonts.bold, color: colors.text },
                headerBackTitleStyle: { fontFamily: Fonts.semiBold },
                contentStyle: { backgroundColor: colors.background },
                animation: reducedMotion ? 'none' : 'default',
              }}>
              {/* These screens draw their own header. */}
              <Stack.Screen name="index" options={{ title: t('my-songs'), headerShown: false }} />
              <Stack.Screen name="add-songs" options={{ title: t('add-song-title'), headerShown: false }} />
              <Stack.Screen name="songs/[id]" options={{ headerShown: false }} />
              {/* Every other screen gets a back button, even when opened directly (deep link). */}
              <Stack.Screen name="settings" options={{ title: t('settings'), headerLeft: () => <BackButton /> }} />
              <Stack.Screen
                name="upgrade"
                options={{ title: t('pro-screen-title'), presentation: 'modal', headerLeft: () => <BackButton variant="close" /> }}
              />
              <Stack.Screen name="setlists/index" options={{ title: t('setlists'), headerLeft: () => <BackButton /> }} />
              <Stack.Screen name="setlists/[id]" options={{ headerLeft: () => <BackButton fallback="/setlists" /> }} />
              <Stack.Screen name="modal" options={{ presentation: 'modal', headerLeft: () => <BackButton variant="close" /> }} />
              <Stack.Screen name="+not-found" options={{ title: 'Oops!', headerLeft: () => <BackButton /> }} />
            </Stack>
          </ThemeProvider>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        </PremiumProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
