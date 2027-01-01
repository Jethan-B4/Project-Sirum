import { useDisplaySettings } from '@/features/settings/SettingsProvider';

const sizes = {
  compact: { height: 36, padding: 12, icon: 19, feedback: 36, target: 48 },
  standard: { height: 44, padding: 16, icon: 22, feedback: 40, target: 48 },
  large: { height: 52, padding: 20, icon: 26, feedback: 44, target: 52 },
};

export function useButtonSize() {
  return sizes[useDisplaySettings().buttonSize] ?? sizes.compact;
}
