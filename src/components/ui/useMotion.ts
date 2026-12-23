import { Easing } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSettings } from '@/features/settings/SettingsProvider';
import { SettingKeys } from '@/lib/settingsKeys';

export function useMotion() {
  const { get } = useSettings();
  const mode = get(SettingKeys.motionTiming);
  const style = get(SettingKeys.motionStyle);
  const reduced = useReducedMotion() || style === 'none';
  const duration = reduced ? 0 : { fast: 180, balanced: 300, relaxed: 460 }[mode];
  const bookDuration = reduced ? 0 : { fast: 340, balanced: 510, relaxed: 740 }[mode];
  return { duration, bookDuration, reduced, style };
}

export function timing(duration: number) {
  return { animation: 'timing' as const, config: { duration, easing: Easing.bezier(0.22, 0.65, 0.3, 1) } };
}
export function stackTiming(duration: number) {
  return { open: timing(duration), close: timing(duration) };
}
