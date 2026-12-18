import { Stack } from 'expo-router/js-stack';
import { useMotion, stackTiming } from '@/components/ui/useMotion';
import { useAppTheme } from '@/theme/ThemeProvider';

export const unstable_settings = { anchor: 'settings' };

export default function PreferencesLayout() {
  const { colors } = useAppTheme();
  const { duration, reduced } = useMotion();
  return <Stack screenOptions={{ headerShown: false,
    animation: reduced ? 'none' : 'slide_from_right', transitionSpec: stackTiming(duration), cardStyle: { backgroundColor: colors.bg } }} />;
}
