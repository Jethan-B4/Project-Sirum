import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import '../../global.css';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { ChromeProvider } from '@/components/chrome/app-bar';
import { getDb } from '@/db/client';
import { AuthProvider } from '@/auth/session';
import { SettingsProvider, useSettings } from '@/features/settings/SettingsProvider';
import { AppThemeProvider, useAppTheme } from '@/theme/ThemeProvider';
import { logger } from '@/lib/logger';

void SplashScreen.preventAutoHideAsync();

function RootNavigation() {
  const { colors } = useAppTheme();
  const { ready } = useSettings();
  const reducedMotion = useReducedMotion();
  if (!ready) return null;
  return <>
    <AnimatedSplashOverlay />
    <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'default',
      contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(main)" />
      <Stack.Screen name="reader/[id]" options={{ animation: reducedMotion ? 'none' : 'slide_from_bottom', animationDuration: 260 }} />
    </Stack>
  </>;
}

export default function RootLayout() {
  useEffect(() => {
    getDb().catch((err) => logger.error('DB init failed', err));
  }, []);

  return (
    <SettingsProvider>
      <AppThemeProvider>
        <AuthProvider>
          <ChromeProvider>
            <RootNavigation />
          </ChromeProvider>
        </AuthProvider>
      </AppThemeProvider>
    </SettingsProvider>
  );
}
