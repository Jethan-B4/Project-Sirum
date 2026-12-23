import { WelcomeTour } from '@/features/settings/WelcomeTour';
import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useMotion, timing } from '@/components/ui/useMotion';

import { BottomNav } from '@/components/chrome/app-bar';
import { useAppTheme } from '@/theme/ThemeProvider';

const renderTabBar = (props: BottomTabBarProps) => <BottomNav {...props} />;

export default function MainLayout() {
  const { colors } = useAppTheme();
  const { duration, reduced, style } = useMotion();
  return (
    <WelcomeTour><Tabs backBehavior="history" tabBar={renderTabBar}
      screenOptions={{ headerShown: false, lazy: true, animation: reduced ? 'none' : style === 'slide' ? 'shift' : 'fade',
        sceneStyleInterpolator: !reduced && style === 'pop' ? ({ current }) => ({ sceneStyle: {
          opacity: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
          transform: [{ scale: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.94, 1, 0.94] }) }],
        } }) : undefined,
        transitionSpec: timing(duration),
        sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="import" options={{ lazy: false }} />
      <Tabs.Screen name="(preferences)" options={{ lazy: false, popToTopOnBlur: true }} />
    </Tabs></WelcomeTour>
  );
}
