import { CardStyleInterpolators } from 'expo-router/js-stack';
import { Easing } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSettings } from '@/features/settings/SettingsProvider';
import { animateLoading, type LoadingArea, SettingKeys } from '@/lib/settingsKeys';

export function useMotion() {
  const { get } = useSettings();
  const mode = get(SettingKeys.motionTiming);
  const style = get(SettingKeys.motionStyle);
  const reduced = useReducedMotion() || style === 'none';
  const duration = reduced ? 0 : { fast: 180, balanced: 300, relaxed: 460 }[mode];
  const bookDuration = reduced ? 0 : { fast: 340, balanced: 510, relaxed: 740 }[mode];
  return { duration, bookDuration, reduced, style };
}

export function useLoadingAnimation(area: LoadingArea) {
  const { get } = useSettings();
  return animateLoading(get(SettingKeys.loadingAnimation), area, useReducedMotion());
}

export function timing(duration: number) {
  return { animation: 'timing' as const, config: { duration, easing: Easing.bezier(0.22, 0.65, 0.3, 1) } };
}
export function stackMotion(style: ReturnType<typeof useMotion>['style'], duration: number) {
  const vertical = style === 'up';
  const slide = style === 'slide';
  return {
    animation: !duration ? 'none' : vertical ? 'slide_from_bottom' : slide ? 'slide_from_right' : 'fade',
    gestureDirection: vertical ? 'vertical' : 'horizontal',
    cardStyleInterpolator: !duration ? CardStyleInterpolators.forNoAnimation :
      vertical ? CardStyleInterpolators.forVerticalIOS :
      slide ? CardStyleInterpolators.forHorizontalIOS :
      style === 'pop' ? CardStyleInterpolators.forScaleFromCenterAndroid : CardStyleInterpolators.forFadeFromCenter,
    transitionSpec: { open: timing(duration), close: timing(duration) },
  } as const;
}
