import { Stack } from 'expo-router/js-stack';
import { useMotion, stackMotion } from '@/components/ui/useMotion';
import { useAppTheme } from '@/theme/ThemeProvider';

export const unstable_settings = { anchor: 'settings' };

export default function PreferencesLayout() {
  const { colors } = useAppTheme();
  const { duration, style } = useMotion();
  return <Stack screenOptions={{ headerShown: false,
    ...stackMotion(style, duration), cardStyle: { backgroundColor: colors.bg } }} />;
}
