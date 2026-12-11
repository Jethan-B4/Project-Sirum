import { ReadingDimmer } from '@/components/ui/ReadingDimmer';
import { type ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { Icon } from './icon';

export type ChoiceProps<T extends string | number | boolean> = {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  fontForOption?: (value: NoInfer<T>) => string;
};

export function ChoiceDropdown<T extends string | number | boolean>({
  options, value, onChange, disabled, fontForOption,
}: ChoiceProps<T>) {
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number; width: number; height: number }>();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, accent, appFont } = useAppTheme();
  const current = options.find(([key]) => key === value)?.[1] ?? String(value);
  const textStyle = (key: T) => ({ fontFamily: fontForOption?.(key) ?? appFont, color: colors.tx, fontSize: 16 });
  function measure() {
    trigger.current?.measureInWindow((x, y, w, h) => {
      if (w && h) setAnchor({ x, y, width: w, height: h });
    });
  }
  const close = () => setAnchor(undefined);
  const topLimit = insets.top + 6;
  const bottomLimit = height - insets.bottom - 6;
  const below = Math.max(0, bottomLimit - (anchor ? anchor.y + anchor.height + 4 : 0));
  const above = Math.max(0, (anchor?.y ?? 0) - 4 - topLimit);
  const rowHeight = Math.max(44, Math.ceil(24 * fontScale) + 16);
  const up = below < options.length * rowHeight + 2 && above > below;
  const menuWidth = Math.min(anchor?.width ?? 0, width - insets.left - insets.right - 12);
  return <>
    <Pressable ref={trigger} accessibilityRole="combobox" accessibilityLabel={current}
      accessibilityState={{ expanded: !!anchor, disabled }} disabled={disabled} onPress={measure} style={{ borderColor: anchor ? accent.hex : colors.ln, backgroundColor: colors.sf }}
      className="my-1 min-h-11 rounded-xl border border-line px-3 flex-row items-center justify-between">
      <Text style={textStyle(value)}>{current}</Text><Icon name={anchor ? 'chevron-up' : 'chevron-down'} size={17} />
    </Pressable>
    {anchor && <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent
      supportedOrientations={['portrait', 'landscape']} onRequestClose={close}>
      <View style={{ flex: 1 }} onLayout={measure} onAccessibilityEscape={close}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss choices" onPress={close} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal style={{
          position: 'absolute', left: Math.max(insets.left + 6, Math.min(anchor.x, width - insets.right - menuWidth - 6)),
          ...(up ? { bottom: height - anchor.y + 4 } : { top: anchor.y + anchor.height + 4 }),
          width: menuWidth, maxHeight: up ? above : below, backgroundColor: colors.sf, borderColor: colors.mu,
          borderWidth: 1, borderRadius: 12, overflow: 'hidden', elevation: 8,
        }}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            {options.map(([key, label]) => <Pressable key={String(key)} accessibilityRole="radio"
              accessibilityState={{ checked: key === value }} onPress={() => { close(); onChange(key); }}
              style={{ minHeight: rowHeight, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row',
                alignItems: 'center', gap: 8, borderRadius: 8, margin: 3, backgroundColor: key === value ? accent.hex : colors.sf }}>
              <Text style={[textStyle(key), { flex: 1 }, key === value && { color: contrastText(accent.hex), fontWeight: 'bold' }]}>{label}</Text>
              {key === value && <Icon name="checkmark" size={18} tone={contrastText(accent.hex)} />}
            </Pressable>)}
          </ScrollView>
          <ReadingDimmer />
        </View>
      </View>
    </Modal>}
  </>;
}
