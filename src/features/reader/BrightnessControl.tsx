import Slider from '@react-native-community/slider';
import Svg, { Path } from 'react-native-svg';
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
      <Svg width={25} height={25} viewBox="0 0 24 24" fill="none" stroke={auto ? accent.hex : colors.mu}
        strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5" />
        <Path d="M8.3 17 12 7l3.7 10m-6.2-3.2h5" />
      </Svg>
    </IconPressable>}
  </View>;
}
