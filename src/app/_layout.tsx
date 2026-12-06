import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import '../../global.css';
import { ChromeProvider } from '@/components/chrome/app-bar';
import { getDb } from '@/db/client';
import { AuthProvider } from '@/auth/session';
import { SettingsProvider, useSettings } from '@/features/settings/SettingsProvider';
import { AppThemeProvider, useAppTheme } from '@/theme/ThemeProvider';
import { logger } from '@/lib/logger';
import { checkOnLaunch, UpdatePrompt } from '@/features/updates/AppUpdates';

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 180 });

function RootNavigation() {
  const { colors } = useAppTheme();
  const { ready } = useSettings();
  const reducedMotion = useReducedMotion();
  useEffect(() => { if (ready) checkOnLaunch(); }, [ready]);
  if (!ready) return null;
  return <View style={{ flex: 1, backgroundColor: colors.bg }} onLayout={() => { void SplashScreen.hideAsync(); }}>
    <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'default',
      contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(main)" />
      <Stack.Screen name="reader/[id]" options={{ animation: reducedMotion ? 'none' : 'slide_from_bottom', animationDuration: 260 }} />
    </Stack>
    <UpdatePrompt />
  </View>;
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
