import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { useAppTheme } from '@/theme/ThemeProvider';

export const unstable_settings = { anchor: 'settings' };

export default function PreferencesLayout() {
  const { colors } = useAppTheme();
  const reducedMotion = useReducedMotion();
  return <Stack screenOptions={{ headerShown: false,
    animation: reducedMotion ? 'none' : 'default', contentStyle: { backgroundColor: colors.bg } }} />;
}
