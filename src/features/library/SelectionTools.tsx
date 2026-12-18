import { useTranslate } from '@/features/settings/useTranslate';
import { useReducedMotion } from 'react-native-reanimated';
import React, { createContext, useContext, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { Icon, type IconName } from '@/components/ui/icon';
import { useAppTheme } from '@/theme/ThemeProvider';

export type SelectionAction = 'all' | 'invert' | 'none';
const HintContext = createContext<(hint: string) => void>(() => {});

export function SelectionToolbar({ children }: { children: React.ReactNode }) {
  const [hint, setHint] = useState('');
  return <HintContext.Provider value={setHint}>
    <View>{children}
      {!!hint && <Text accessibilityLiveRegion="polite" className="font-ui text-mu text-center py-1">{hint}</Text>}
    </View>
  </HintContext.Provider>;
}

export function SelectionButton({ icon, label, crossed, disabled, onPress }: {
  icon: IconName; label: string; crossed?: boolean; disabled?: boolean; onPress(): void;
}) {
  const { accent } = useAppTheme();
  const t = useTranslate();
  const hint = useContext(HintContext);
  const reduced = useReducedMotion();
  const held = useRef(false);
  const scale = useRef(new Animated.Value(1)).current;
  function animate(toValue: number) {
    Animated.timing(scale, { toValue, duration: reduced ? 0 : 75, useNativeDriver: true }).start();
  }
  return <Pressable accessibilityRole="button" accessibilityLabel={t(label)} accessibilityState={{ disabled }}
    delayLongPress={360}
    onPressIn={() => { held.current = false; animate(0.9); }}
    onLongPress={() => { held.current = true; hint(t(label)); }}
    onPressOut={() => { animate(1); hint(''); }}
    onPress={() => { if (!held.current && !disabled) onPress(); }}>
    {({ pressed }) => <Animated.View className="h-12 w-12 items-center justify-center rounded-xl"
      style={{ opacity: disabled ? 0.45 : 1, transform: [{ scale }] }}>
      {pressed && <View pointerEvents="none" style={{ position: 'absolute', width: 34, height: 34, borderRadius: 17, backgroundColor: accent.hex + '19' }} />}
      <Icon name={icon} tone={pressed ? 'accent' : 'default'} />
      {crossed && <View className="absolute"><Icon name="close" size={14} tone={pressed ? 'accent' : 'default'} /></View>}
    </Animated.View>}
  </Pressable>;
}

export function SelectionTools({ onChange }: { onChange(action: SelectionAction): void }) {
  return <View className="flex-row items-center">
    <SelectionButton icon="checkbox-outline" label="Select all" onPress={() => onChange('all')} />
    <SelectionButton icon="square-outline" label="Select all except currently selected" onPress={() => onChange('invert')} />
    <SelectionButton icon="square-outline" crossed label="Unselect all" onPress={() => onChange('none')} />
  </View>;
}
