import { useLauncherBooks } from '@/features/library/useLauncherBooks';
import { useFonts } from 'expo-font';
import { Stack, CardStyleInterpolators } from 'expo-router/js-stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useMotion, stackTiming } from '@/components/ui/useMotion';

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
  const { reduced, duration, bookDuration, style } = useMotion();
  useEffect(() => { if (ready) checkOnLaunch(); }, [ready]);
  useEffect(() => { if (ready) return watchBackupSchedule(); }, [ready]);
  if (!ready || (!fontsReady && !fontError)) return null;
  return <View style={{ flex: 1, backgroundColor: colors.bg }} onLayout={() => { void SplashScreen.hideAsync(); }}>
    <StatusBar style={isDark ? 'light' : 'dark'} hidden={false} />
    <Stack screenOptions={{ headerShown: false, animation: reduced ? 'none' : 'fade', transitionSpec: stackTiming(duration),
      cardStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(main)" />
      <Stack.Screen name="reader/[id]" options={{ animation: reduced ? 'none' : style === 'slide' ? 'slide_from_bottom' : 'fade',
        gestureEnabled: false, transitionSpec: stackTiming(bookDuration),
        cardStyleInterpolator: reduced ? CardStyleInterpolators.forNoAnimation :
          style === 'slide' ? CardStyleInterpolators.forVerticalIOS :
          style === 'pop' ? CardStyleInterpolators.forScaleFromCenterAndroid : CardStyleInterpolators.forFadeFromCenter }} />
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
