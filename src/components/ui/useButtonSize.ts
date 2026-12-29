import { useSetting } from '@/features/settings/SettingsProvider';
import { SettingKeys } from '@/lib/settingsKeys';

const sizes = {
  compact: { height: 36, padding: 12, icon: 19, target: 48 },
  standard: { height: 44, padding: 16, icon: 22, target: 48 },
  large: { height: 52, padding: 20, icon: 26, target: 52 },
};

export function useButtonSize() {
  return sizes[useSetting(SettingKeys.buttonSize)] ?? sizes.compact;
}
