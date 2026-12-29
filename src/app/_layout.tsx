import { useLauncherBooks } from '@/features/library/useLauncherBooks';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router/js-stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useMotion, stackMotion } from '@/components/ui/useMotion';

import '../../global.css';
import { ChromeProvider } from '@/components/chrome/app-bar';
import { ConfirmationProvider } from '@/components/ui/useConfirmation';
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
  const { colors, isDark } = useAppTheme();
  useLauncherBooks();
  const { ready } = useSettings();
  const [fontsReady, fontError] = useFonts({
    Lora: require('../../assets/fonts/lora/Regular.ttf'),
    Neuton: require('../../assets/fonts/neuton/Regular.ttf'),
    AlegreyaSans: require('../../assets/fonts/alegreyasans/Regular.ttf'),
    Lato: require('../../assets/fonts/lato/Regular.ttf'),
    Literata: require('../../assets/fonts/literata/Regular.ttf'),
    AtkinsonHyperlegible: require('../../assets/fonts/atkinsonhyperlegible/Regular.ttf'),
  });
  const { duration, bookDuration, style } = useMotion();
  useEffect(() => { if (ready) checkOnLaunch(); }, [ready]);
  useEffect(() => { if (ready) return watchBackupSchedule(); }, [ready]);
  if (!ready || (!fontsReady && !fontError)) return null;
  return <View style={{ flex: 1, backgroundColor: colors.bg }} onLayout={() => { void SplashScreen.hideAsync(); }}>
    <StatusBar style={isDark ? 'light' : 'dark'} hidden={false} />
    <Stack screenOptions={{ headerShown: false, ...stackMotion(style, duration),
      cardStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(main)" />
      <Stack.Screen name="reader/[id]" options={{ ...stackMotion(style, bookDuration), gestureEnabled: false }} />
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
            <ConfirmationProvider><RootNavigation /></ConfirmationProvider>
          </ChromeProvider>
        </AuthProvider>
      </AppThemeProvider>
    </SettingsProvider>
  );
}
