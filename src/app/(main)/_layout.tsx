import { WelcomeTour } from '@/features/settings/WelcomeTour';
import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useReducedMotion } from 'react-native-reanimated';

import { BottomNav } from '@/components/chrome/app-bar';
import { useAppTheme } from '@/theme/ThemeProvider';

const renderTabBar = (props: BottomTabBarProps) => <BottomNav {...props} />;

export default function MainLayout() {
  const { colors } = useAppTheme();
  const reducedMotion = useReducedMotion();
  return (
    <WelcomeTour><Tabs backBehavior="history" tabBar={renderTabBar}
      screenOptions={{ headerShown: false, lazy: true, animation: reducedMotion ? 'none' : 'fade',
        sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="import" options={{ lazy: false }} />
      <Tabs.Screen name="(preferences)" options={{ lazy: false, popToTopOnBlur: true }} />
    </Tabs></WelcomeTour>
  );
}
