import Slider from '@react-native-community/slider';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Icon, IconPressable } from '@/components/ui/icon';
import { MIN_READER_BRIGHTNESS, readerBrightnessPercent, type BrightnessPreference } from '@/lib/settingsKeys';
import { useAppTheme } from '@/theme/ThemeProvider';

export function BrightnessControl({ preference, devicePercent, onChange }: {
  preference: BrightnessPreference; devicePercent: number | null; onChange(value: BrightnessPreference): void;
}) {
  const { accent, colors } = useAppTheme();
  const [drag, setDrag] = useState<number | null>(null);
  const auto = preference === 'auto';
  const percent = auto ? devicePercent : preference;
  return <View className="flex-row items-center">
    <Icon name="sunny-outline" size={16} tone="muted" />
    <Slider accessibilityLabel="Screen brightness" style={{ flex: 1, height: 44 }} minimumValue={MIN_READER_BRIGHTNESS} maximumValue={100}
      step={1} value={readerBrightnessPercent(percent ?? 100)} minimumTrackTintColor={accent.hex} maximumTrackTintColor={colors.ln} thumbTintColor={accent.hex}
      onValueChange={setDrag} onSlidingComplete={value => { setDrag(null); onChange(value); }} />
    <Text className="font-ui text-mu text-xs">{drag !== null ? drag + '%' : auto ? 'Auto' : percent + '%'}</Text>
    {(Platform.OS === 'android' || Platform.OS === 'ios') && <IconPressable accessibilityRole="togglebutton" accessibilityState={{ checked: auto }}
      accessibilityLabel="Use device brightness" accessibilityHint="Follows the brightness set by your device"
      className="w-11 h-11 items-center justify-center" onPress={() => onChange(auto ? readerBrightnessPercent(devicePercent ?? 100) : 'auto')}>
      <MaterialCommunityIcons name="brightness-auto" size={25} color={auto ? accent.hex : colors.mu} />
    </IconPressable>}
  </View>;
}
