import { Stack, CardStyleInterpolators } from 'expo-router/js-stack';
import { useMotion, stackTiming } from '@/components/ui/useMotion';
import { useAppTheme } from '@/theme/ThemeProvider';

export const unstable_settings = { anchor: 'settings' };

export default function PreferencesLayout() {
  const { colors } = useAppTheme();
  const { duration, reduced, style } = useMotion();
  return <Stack screenOptions={{ headerShown: false,
    animation: reduced ? 'none' : style === 'slide' ? 'slide_from_right' : 'fade',
    cardStyleInterpolator: reduced ? CardStyleInterpolators.forNoAnimation :
      style === 'slide' ? CardStyleInterpolators.forHorizontalIOS :
      style === 'pop' ? CardStyleInterpolators.forScaleFromCenterAndroid : CardStyleInterpolators.forFadeFromCenter,
    transitionSpec: stackTiming(duration), cardStyle: { backgroundColor: colors.bg } }} />;
}
