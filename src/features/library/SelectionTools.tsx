import { useTranslate } from '@/features/settings/useTranslate';
import React, { createContext, useContext, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Icon, IconPressable, type IconName } from '@/components/ui/icon';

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
  const t = useTranslate();
  const hint = useContext(HintContext);
  const held = useRef(false);
  return <IconPressable accessibilityRole="button" accessibilityLabel={t(label)} accessibilityState={{ disabled }}
    className="h-12 w-12 items-center justify-center" delayLongPress={360}
    onPressIn={() => { held.current = false; }}
    onLongPress={() => { held.current = true; hint(t(label)); }}
    onPressOut={() => hint('')}
    onPress={() => { if (!held.current && !disabled) onPress(); }}>
    <View style={{ opacity: disabled ? 0.45 : 1, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} />
      {crossed && <View className="absolute"><Icon name="close" size={14} /></View>}
    </View>
  </IconPressable>;
}

export function SelectionTools({ onChange }: { onChange(action: SelectionAction): void }) {
  return <View className="flex-row items-center">
    <SelectionButton icon="checkbox-outline" label="Select all" onPress={() => onChange('all')} />
    <SelectionButton icon="square-outline" label="Select all except currently selected" onPress={() => onChange('invert')} />
    <SelectionButton icon="square-outline" crossed label="Unselect all" onPress={() => onChange('none')} />
  </View>;
}
