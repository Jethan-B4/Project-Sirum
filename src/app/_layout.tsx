import { useLauncherBooks } from '@/features/library/useLauncherBooks';
import { useFonts } from 'expo-font';
import { SettingKeys } from '@/lib/settingsKeys';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import '../../global.css';
import { ChromeProvider } from '@/components/chrome/app-bar';
import { watchBackupSchedule } from '@/features/backup/schedule';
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
  useLauncherBooks();
  const { ready, get } = useSettings();
  const [fontsReady, fontError] = useFonts({
    Lato: require('../../assets/fonts/lato/Regular.ttf'),
    Literata: require('../../assets/fonts/literata/Regular.ttf'),
    AtkinsonHyperlegible: require('../../assets/fonts/atkinsonhyperlegible/Regular.ttf'),
  });
  const duration = { fast: 180, balanced: 280, relaxed: 400 }[get(SettingKeys.motionTiming)];
  const reducedMotion = useReducedMotion();
  useEffect(() => { if (ready) checkOnLaunch(); }, [ready]);
  useEffect(() => { if (ready) return watchBackupSchedule(); }, [ready]);
  if (!ready || (!fontsReady && !fontError)) return null;
  return <View style={{ flex: 1, backgroundColor: colors.bg }} onLayout={() => { void SplashScreen.hideAsync(); }}>
    <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'default',
      contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(main)" />
      <Stack.Screen name="reader/[id]" options={{ animation: reducedMotion ? 'none' : 'fade_from_bottom', animationTypeForReplace: 'pop', animationDuration: duration }} />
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
